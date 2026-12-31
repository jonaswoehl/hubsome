import type {
    AiToolDefinition,
    AiToolDescription,
    EditorContent,
    Page,
    Post,
    Resource,
    ResourceUUID,
    Tag
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";
import { toEditorHtml } from "@src/scripts/editor/editor.js";
import { htmlToMarkdown } from "@src/scripts/shared/convert.js";
import { deleteItemImage, getCoverPath, getImageType, getItemImage, imageListDescription, imageSourceDescription, imageTypeDescription, listAssetImage, listItemImage, setItemImage } from "@src/scripts/file/item-image.js";
import { getPersonName } from "@src/scripts/shared/issuer.js";

/**
 * the tools of hubsome itself: pages, posts, tags and the items of the custom resources. they write through the same
 * hooks as the backend, so every change is validated and recorded as an event like one made by hand.
 *
 * none of them is offered by the mcp server (`mcp`): it has tools of its own for pages, posts and custom resources,
 * bound to the scope of an api key
 */

type Site = Page | Post;
type SiteResource = "page" | "post";

/** the items a list hands the model at most - it is told when there are more */
const listLimit = 200;

/** the content of an item handed to the model is cut to this many characters */
const contentLength = 20000;

function getSite(resource: SiteResource, argument: Record<string, any>): Site {
    const all = core.cache.core.get<Site>(resource) ?? [];
    const item = typeof argument.uuid === "string" && argument.uuid
        ? all.find(entry => entry.uuid === argument.uuid)
        : typeof argument.slug === "string" && argument.slug
            ? all.find(entry => entry.slug === argument.slug)
            : undefined;
    if (!item) {
        throw `${resource} not found - give its uuid or slug as the list names them`;
    }
    return item;
}

function summarizeSite(resource: SiteResource, item: Site): Record<string, unknown> {
    return {
        uuid: item.uuid,
        slug: item.slug,
        title: item.title,
        published: Boolean(item.published),
        restricted: Boolean(item.restricted),
        meta_title: item.meta_title ?? null,
        tag: (item.tag ?? []).map(entry => entry.name),
        cover: getCoverPath(resource, item.uuid),
        updated_at: item.updated_at ?? item.created_at
    };
}

async function detailSite(resource: SiteResource, item: Site): Promise<Record<string, unknown>> {
    const html = await toEditorHtml(item.content).catch(() => null);
    const markdown = html ? htmlToMarkdown(html).trim() : "";
    return {
        ...summarizeSite(resource, item),
        media: getItemImage(resource, item.uuid),
        meta_description: item.meta_description ?? null,
        url: (item as unknown as { url?: string }).url ?? null,
        content_markdown: markdown.length > contentLength ? `${markdown.slice(0, contentLength)} … (cut)` : markdown
    };
}

/** creates a page or a post with the two properties both need - the rest is patched in afterwards */
async function createSite(resource: SiteResource, slug: string, title: string, createdBy: ResourceUUID): Promise<Site> {
    return resource === "page"
        ? await hook["page/create"]({ slug, title, created_by: createdBy })
        : await hook["post/create"]({ slug, title, created_by: createdBy });
}

/** markdown as the content of the editor - one markdown card */
function toContent(markdown: unknown): EditorContent[] | undefined {
    return typeof markdown === "string"
        ? [{ type: "markdown", data: markdown } as EditorContent]
        : undefined;
}

/** the properties of a page or post the model may write, taken from the arguments of a call */
function toSitePatch(argument: Record<string, any>): Record<string, unknown> {
    const content = toContent(argument.content_markdown);
    return shared.object.stripUndefined({
        slug: typeof argument.slug === "string" ? argument.slug : undefined,
        title: typeof argument.title === "string" ? argument.title : undefined,
        meta_title: typeof argument.meta_title === "string" ? argument.meta_title : undefined,
        meta_description: typeof argument.meta_description === "string" ? argument.meta_description : undefined,
        published: typeof argument.published === "boolean" ? argument.published : undefined,
        restricted: typeof argument.restricted === "boolean" ? argument.restricted : undefined,
        tag: Array.isArray(argument.tag) ? argument.tag.filter((item: unknown) => typeof item === "string") : undefined,
        ...(content ? { content } : {})
    });
}

/**
 * what an item is called - by the identifier of its custom resource, otherwise its name, title or the name of the person.
 * null when it has none
 */
function getItemName(resource: string, item: Record<string, any>): string | null {
    const identifier = (core.cache.core.get<Resource>("resource") ?? []).find(entry => entry.code === resource)?.identifier;
    const name = [identifier ? item[identifier] : null, item.name, item.title, getPersonName(item), item.code, item.slug]
        .find(value => (typeof value === "string" && value.trim()) || typeof value === "number");
    return name === undefined ? null : String(name);
}

/**
 * the items a value refers to by their names - an item that is not found stays its uuid, so the user sees that the
 * model named one that does not exist
 */
function toReferenceName(resource: string, value: unknown): string {
    const list = (Array.isArray(value) ? value : [value]).map(function (entry) {
        const { uuid, ...rest } = entry && typeof entry === "object" ? entry as Record<string, unknown> : { uuid: entry };
        if (typeof uuid !== "string") {
            return JSON.stringify(entry);
        }
        const item = core.cache.core.findResourceByKey<Record<string, any>>(resource, "uuid", uuid);
        const name = (item ? getItemName(resource, item) : null) ?? uuid;
        // what is stored along with the link is part of what the user confirms
        return Object.keys(rest).length > 0 ? `${name} ${JSON.stringify(rest)}` : name;
    });
    return list.join(", ");
}

/**
 * the properties a call sets, for the plan the user confirms - the values in full, as they are written, but items by
 * their names
 * @param reference the resource the uuids of a property belong to, by the name of the property
 */
function toChange(data: unknown, reference: Record<string, string>): AiToolDescription["change"] {
    const entry = Object.entries(data && typeof data === "object" ? data : {});
    return entry.length > 0
        ? entry.map(function ([name, value]) {
            const resource = Object.hasOwn(reference, name) ? reference[name] : undefined;
            const empty = value === null || value === "" || (Array.isArray(value) && value.length === 0);
            return { name, value: resource && !empty ? toReferenceName(resource, value) : JSON.stringify(value) ?? null };
        })
        : null;
}

const siteProperty = {
    slug: { type: "string", description: "the address of the item, lower case with hyphens, e.g. about-us" },
    title: { type: "string" },
    meta_title: { type: "string", description: "for search engines, at most 60 characters" },
    meta_description: { type: "string", description: "for search engines, at most 155 characters" },
    published: { type: "boolean", description: "true puts the item live on the website" },
    restricted: { type: "boolean", description: "true shows the item to signed in members only" },
    tag: { type: "array", items: { type: "string" }, description: "the uuids of the tags, see list_tags - replaces the tags of the item" },
    content_markdown: { type: "string", description: "the whole content as markdown - replaces the content of the item" }
};

const siteIdentifier = {
    uuid: { type: "string", description: "the uuid of the item" },
    slug: { type: "string", description: "the slug of the item, if the uuid is not known" }
};

/** the tools of pages and of posts are the same but for their names */
function siteTool(resource: SiteResource, name: { one: string; many: string }): AiToolDefinition[] {
    const label = (argument: Record<string, any>) => {
        try {
            const item = getSite(resource, argument);
            return `"${item.title || item.slug}" (/${item.slug})`;
        } catch {
            return String(argument.uuid ?? argument.slug ?? "?");
        }
    };
    return [
        {
            name: `list_${name.many}`,
            description: `Lists the ${name.many} with uuid, slug, title, whether they are published, and their tags.`,
            parameters: {
                type: "object",
                properties: {
                    published: { type: "boolean", description: "only published (true) or only unpublished (false) ones" },
                    search: { type: "string", description: "only items whose title or slug holds this text" }
                }
            },
            resource,
            action: "read",
            run: function (argument) {
                const search = typeof argument.search === "string" ? argument.search.toLowerCase() : "";
                const item = (core.cache.core.get<Site>(resource) ?? []).filter(entry =>
                    (typeof argument.published !== "boolean" || Boolean(entry.published) === argument.published) &&
                    (!search || `${entry.title ?? ""} ${entry.slug ?? ""}`.toLowerCase().includes(search))
                );
                return {
                    count: item.length,
                    ...(item.length > listLimit ? { note: `only the first ${listLimit} are listed - narrow it down with search` } : {}),
                    item: item.slice(0, listLimit).map(entry => summarizeSite(resource, entry))
                };
            }
        },
        {
            name: `get_${name.one}`,
            description: `Reads one ${name.one} with its meta data and its content as markdown.`,
            parameters: { type: "object", properties: siteIdentifier },
            resource,
            action: "read",
            run: argument => detailSite(resource, getSite(resource, argument))
        },
        {
            name: `create_${name.one}`,
            description: `Creates a ${name.one}. It is a draft unless published is true.`,
            parameters: {
                type: "object",
                properties: siteProperty,
                required: ["slug", "title"]
            },
            resource,
            action: "create",
            describe: argument => `create the ${name.one} "${argument.title}" (/${argument.slug})${argument.published ? ", published" : " as a draft"}`,
            run: async function (argument, actor) {
                const created = await createSite(resource, String(argument.slug), String(argument.title), actor.uuid);
                const { slug: _slug, title: _title, ...patch } = toSitePatch(argument);
                const item = Object.keys(patch).length > 0
                    ? await hook["shared/patch"](created.uuid, resource, patch, { updated_by: actor.uuid })
                    : created;
                return summarizeSite(resource, item as unknown as Site);
            }
        },
        {
            name: `update_${name.one}`,
            description: `Changes a ${name.one}. Only what is given is changed. Set published to publish it or take it offline. The cover is set with set_item_media.`,
            parameters: {
                type: "object",
                // the identifier last: `slug` names the item here, a new address is `slug_new`
                properties: { ...siteProperty, ...siteIdentifier, slug_new: { type: "string", description: "a new slug (address) for the item" } },
            },
            resource,
            action: "update",
            describe: function (argument) {
                const { uuid: _uuid, slug: _slug, slug_new: slugNew, ...data } = argument;
                const change = toChange({ ...(slugNew ? { slug: slugNew } : {}), ...data }, { tag: "tag" })
                    ?.map(item => (item.name === "content_markdown" ? { name: "content (replaced)", value: null } : item)) ?? null;
                return { text: `change the ${name.one} ${label(argument)}${change ? "" : " - nothing"}`, change };
            },
            run: async function (argument, actor) {
                const item = getSite(resource, argument);
                if (typeof argument.slug === "string" && argument.slug && argument.slug !== item.slug) {
                    throw "slug names the item to change and does not fit the uuid - to rename the item, give the new slug as slug_new";
                }
                const { slug: _slug, ...patch } = toSitePatch(argument);
                if (typeof argument.slug_new === "string" && argument.slug_new) {
                    patch.slug = argument.slug_new;
                }
                if (Object.keys(patch).length === 0) {
                    throw "nothing to change was given";
                }
                const updated = await hook["shared/patch"](item.uuid, resource, patch, { updated_by: actor.uuid });
                return summarizeSite(resource, updated as unknown as Site);
            }
        },
        {
            name: `duplicate_${name.one}`,
            description: `Copies a ${name.one} with its content, settings and tags. The copy is a draft.`,
            parameters: {
                type: "object",
                properties: {
                    ...siteIdentifier,
                    title: { type: "string", description: "the title of the copy - the title with (Copy) otherwise" },
                    slug_new: { type: "string", description: "the slug of the copy - the slug with -copy otherwise" }
                }
            },
            resource,
            action: "create",
            describe: argument => `duplicate the ${name.one} ${label(argument)}${argument.title ? ` as "${argument.title}"` : ""}`,
            run: async function (argument, actor) {
                const item = getSite(resource, argument);
                const slug = typeof argument.slug_new === "string" && argument.slug_new ? argument.slug_new : shared.slug.getCopy(item.slug);
                const title = typeof argument.title === "string" && argument.title ? argument.title : `${item.title ?? item.slug} (Copy)`;
                const created = await createSite(resource, slug, title, actor.uuid);
                // like the duplicate of the backend
                const copy = {
                    uuid: created.uuid,
                    slug,
                    title,
                    content: item.content,
                    restricted: item.restricted,
                    published: false,
                    search_exclude: item.search_exclude,
                    sitemap_exclude: item.sitemap_exclude,
                    param_allow: item.param_allow,
                    updated_by: actor.uuid,
                    tag: item.tag?.map(({ uuid }) => uuid) ?? null,
                    policy: item.policy?.map(({ uuid }) => uuid) ?? null,
                    collection: item.collection?.map(({ uuid }) => uuid) ?? null,
                    field: shared.field.getCopyValues(item)
                };
                // the meta data per kind: a page and a post type it differently
                const updated = resource === "page"
                    ? await hook["page/update"]({
                        ...copy,
                        meta_title: (item as Page).meta_title,
                        meta_description: (item as Page).meta_description,
                        description: (item as Page).description
                    })
                    : await hook["post/update"]({
                        ...copy,
                        meta_title: (item as Post).meta_title,
                        meta_description: (item as Post).meta_description,
                        excerpt: (item as Post).excerpt,
                        featured: false,
                        author: (item as Post).author?.map(({ uuid }) => uuid) ?? null
                    });
                return summarizeSite(resource, updated as unknown as Site);
            }
        },
        {
            name: `delete_${name.one}`,
            description: `Deletes a ${name.one}. This can not be undone.`,
            parameters: { type: "object", properties: siteIdentifier },
            resource,
            action: "delete",
            describe: argument => `permanently delete the ${name.one} ${label(argument)}`,
            run: async function (argument) {
                const item = getSite(resource, argument);
                if (resource === "page") {
                    await hook["page/delete"](item.uuid);
                } else {
                    await hook["post/delete"](item.uuid);
                }
                return { deleted: item.uuid, title: item.title };
            }
        }
    ];
}

/** a custom resource by its code - the tools for any resource reach the custom ones only */
function getCustomResource(code: unknown): Resource {
    const resource = (core.cache.core.get<Resource>("resource") ?? []).find(item => item.code === code);
    if (!resource) {
        throw `there is no custom resource ${String(code)} - see list_resources`;
    }
    return resource;
}

/** whether the items of a resource are data of people - members and businesses, and resources built on them */
export function isPersonalResource(code: string): boolean {
    if (["member", "business", "user", "order", "cart", "payment", "subscription"].includes(code)) {
        return true;
    }
    const template = (core.cache.core.get<Resource>("resource") ?? []).find(item => item.code === code)?.template;
    return template === "member" || template === "business";
}

function getItem(resource: Resource, uuid: unknown): Record<string, any> & { uuid: ResourceUUID } {
    const item = (core.cache.core.get<Record<string, any> & { uuid: ResourceUUID }>(resource.code) ?? []).find(entry => entry.uuid === uuid);
    if (!item) {
        throw `${resource.code} with uuid ${String(uuid)} not found`;
    }
    return item;
}

/**
 * the names of the images of an item by their type, for a list - null without any
 */
function getImageName(resource: string, uuid: ResourceUUID): Record<string, string[]> | null {
    const media = getItemImage(resource, uuid);
    return media ? Object.fromEntries(Object.entries(media).map(([type, image]) => [type, image.map(item => item.name)])) : null;
}

/** an item without what the model has no use for - the bookkeeping and nested records */
function toItem(resource: Resource, item: Record<string, any>): Record<string, unknown> {
    const result: Record<string, unknown> = { uuid: item.uuid, slug: item.slug ?? null, published: item.published ?? item.active ?? null };
    for (const field of resource.field ?? []) {
        if (field.api_exclude || ["media", "multi_media"].includes(field.type)) {
            continue;
        }
        const value = item[field.code];
        result[field.code] = Array.isArray(value)
            ? value.map(entry => (entry && typeof entry === "object" ? (entry as { uuid?: string }).uuid ?? entry : entry))
            : value ?? null;
    }
    return result;
}

/**
 * the fields of a custom resource that link to other items, with the resource they link to
 */
function getReference(code: unknown): Record<string, string> {
    const field = (core.cache.core.get<Resource>("resource") ?? []).find(item => item.code === code)?.field ?? [];
    return Object.fromEntries(field.flatMap(item => (item.source_resource ? [[item.code, item.source_resource]] : [])));
}

function describeItem(argument: Record<string, any>): string {
    try {
        const resource = getCustomResource(argument.resource);
        const item = getItem(resource, argument.uuid);
        const name = getItemName(resource.code, item);
        return `${resource.name} ${name ? `"${name}"` : item.uuid}`;
    } catch {
        return `${String(argument.resource)} ${String(argument.uuid ?? "")}`;
    }
}

const itemTool: AiToolDefinition[] = [
    {
        name: "list_resources",
        description: "Lists the custom resources of this website with their code and their fields. Call it before working with the items of a resource.",
        parameters: { type: "object", properties: {} },
        // everyone with a custom resource to work on may see which ones there are - their items are checked on their own
        resource: "*",
        action: "read",
        run: function (argument, actor) {
            return (core.cache.core.get<Resource>("resource") ?? [])
                .filter(item => actor.can(item.code, "read"))
                .map(item => ({
                    code: item.code,
                    name: item.name,
                    media: getImageType(item.code).map(({ type }) => type),
                    field: (item.field ?? [])
                        .filter(field => !field.api_exclude && !["media", "multi_media"].includes(field.type))
                        .map(field => ({
                            code: field.code,
                            name: field.name,
                            type: field.type,
                            required: Boolean(field.required),
                            ...(field.source_option?.length ? { option: field.source_option } : {}),
                            ...(field.source_resource ? { references: field.source_resource } : {})
                        }))
                }));
        }
    },
    {
        name: "list_items",
        description: "Lists the items of a custom resource with their fields.",
        parameters: {
            type: "object",
            properties: {
                resource: { type: "string", description: "the code of the custom resource, see list_resources" },
                search: { type: "string", description: "only items with this text in one of their fields" }
            },
            required: ["resource"]
        },
        resource: "*",
        action: "read",
        run: function (argument) {
            const resource = getCustomResource(argument.resource);
            const search = typeof argument.search === "string" ? argument.search.toLowerCase() : "";
            const item = (core.cache.core.get<Record<string, any>>(resource.code) ?? [])
                .map(entry => toItem(resource, entry))
                .filter(entry => !search || JSON.stringify(entry).toLowerCase().includes(search));
            return {
                count: item.length,
                ...(item.length > listLimit ? { note: `only the first ${listLimit} are listed - narrow it down with search` } : {}),
                // a field of its own may be called media
                item: item.slice(0, listLimit).map(entry => ({ media: getImageName(resource.code, String(entry.uuid)), ...entry }))
            };
        }
    },
    {
        name: "create_item",
        description: "Creates an item of a custom resource.",
        parameters: {
            type: "object",
            properties: {
                resource: { type: "string", description: "the code of the custom resource, see list_resources" },
                data: { type: "object", description: "the values of the fields by their code, see list_resources" }
            },
            required: ["resource", "data"]
        },
        resource: "*",
        action: "create",
        describe: argument => ({ text: `create an item of ${String(argument.resource)}`, change: toChange(argument.data, getReference(argument.resource)) }),
        run: async function (argument, actor) {
            const resource = getCustomResource(argument.resource);
            const created = await hook["shared/create"](
                { ...(argument.data && typeof argument.data === "object" ? argument.data : {}), created_by: actor.uuid },
                resource.code
            );
            return toItem(resource, created as Record<string, any>);
        }
    },
    {
        name: "update_item",
        description: "Changes an item of a custom resource. Only the fields given are changed.",
        parameters: {
            type: "object",
            properties: {
                resource: { type: "string", description: "the code of the custom resource" },
                uuid: { type: "string" },
                data: { type: "object", description: "the fields to change by their code" }
            },
            required: ["resource", "uuid", "data"]
        },
        resource: "*",
        action: "update",
        describe: function (argument) {
            const change = toChange(argument.data, getReference(argument.resource));
            return { text: `change ${describeItem(argument)}${change ? "" : " - nothing"}`, change };
        },
        run: async function (argument, actor) {
            const resource = getCustomResource(argument.resource);
            const item = getItem(resource, argument.uuid);
            const updated = await hook["shared/patch"](
                item.uuid,
                resource.code,
                argument.data && typeof argument.data === "object" ? argument.data : {},
                { updated_by: actor.uuid }
            );
            return toItem(resource, updated as Record<string, any>);
        }
    },
    {
        name: "delete_item",
        description: "Deletes an item of a custom resource. This can not be undone.",
        parameters: {
            type: "object",
            properties: {
                resource: { type: "string", description: "the code of the custom resource" },
                uuid: { type: "string" }
            },
            required: ["resource", "uuid"]
        },
        resource: "*",
        action: "delete",
        describe: argument => `permanently delete ${describeItem(argument)}`,
        run: async function (argument) {
            const resource = getCustomResource(argument.resource);
            const item = getItem(resource, argument.uuid);
            await hook["shared/delete"](item.uuid, resource.code);
            return { deleted: item.uuid };
        }
    }
];

/**
 * the item an image belongs to - a page, a post or an item of a custom resource
 */
function getImageOwner(argument: Record<string, any>): { resource: string; uuid: ResourceUUID } {
    const resource = String(argument.resource);
    const item = resource === "page" || resource === "post"
        ? getSite(resource, { uuid: argument.uuid })
        : getItem(getCustomResource(resource), argument.uuid);
    return { resource, uuid: item.uuid };
}

function describeImageOwner(argument: Record<string, any>): string {
    try {
        const { resource, uuid } = getImageOwner(argument);
        return `the ${resource} "${toReferenceName(resource, uuid)}"`;
    } catch {
        return `${String(argument.resource)} ${String(argument.uuid ?? "")}`;
    }
}

const imageProperty = {
    resource: { type: "string", description: "page, post or the code of a custom resource" },
    uuid: { type: "string", description: "the uuid of the item" },
    type: { type: "string", description: imageTypeDescription }
};

const imageTool: AiToolDefinition[] = [
    {
        name: "list_media",
        description: imageListDescription.tool,
        parameters: {
            type: "object",
            properties: {
                resource: { type: "string", description: "only the images of the items of this resource: page, post or the code of a custom resource" },
                uuid: { type: "string", description: imageListDescription.uuid },
                type: { type: "string", description: imageListDescription.type },
                asset: { type: "boolean", description: imageListDescription.asset },
                offset: { type: "integer", description: "the first entry, default 0" }
            }
        },
        // called without a resource it lists those of all the user may read
        resource: "*",
        action: "read",
        run: async function (argument, actor) {
            const text = (value: unknown) => (typeof value === "string" && value ? value : undefined);
            const resource = text(argument.resource);
            // the data of people is only handed out when their resource is named - that is what the call is checked by
            const readable = ["page", "post", ...(core.cache.core.get<Resource>("resource") ?? []).map(item => item.code)]
                .filter(item => actor.can(item, "read") && (item === resource || !isPersonalResource(item)));
            const item = argument.asset === true
                ? (await listAssetImage()).map(entry => ({ path: entry }))
                : await listItemImage({ resource, uuid: text(argument.uuid), type: text(argument.type) }, {
                    resource: readable,
                    getReachable: code => (core.cache.core.get<{ uuid: ResourceUUID }>(code) ?? []).map(entry => entry.uuid)
                });
            const offset = Math.max(0, Math.trunc(Number(argument.offset) || 0));
            const end = offset + listLimit;
            return {
                count: item.length,
                ...(item.length > end ? { note: `there are more - go on with the offset ${end}` } : {}),
                item: item.slice(offset, end)
            };
        }
    },
    {
        name: "set_item_media",
        description: "Sets a media of an item - an image, e.g. the cover of a post. The one there is is replaced, a multi_media field gets one more.",
        parameters: {
            type: "object",
            properties: { ...imageProperty, source: { type: "string", description: imageSourceDescription } },
            required: ["resource", "uuid", "type", "source"]
        },
        resource: "*",
        action: "update",
        describe: function (argument) {
            const source = String(argument.source ?? "");
            return {
                text: `set an image of ${describeImageOwner(argument)}`,
                change: [{ name: String(argument.type), value: /^data:/i.test(source) ? "a new image" : source }]
            };
        },
        run: async function (argument, actor) {
            const owner = getImageOwner(argument);
            const media = await setItemImage(
                { ...owner, type: String(argument.type), source: String(argument.source ?? ""), created_by: actor.uuid },
                resource => actor.can(resource, "read")
            );
            return { ...owner, media };
        }
    },
    {
        name: "delete_item_media",
        description: "Deletes a media of an item - an image, e.g. the cover of a post. This can not be undone.",
        parameters: {
            type: "object",
            properties: { ...imageProperty, name: { type: "string", description: "the name of the image, only for a multi_media field - see media of the item" } },
            required: ["resource", "uuid", "type"]
        },
        resource: "*",
        // an image is part of its item
        action: "update",
        describe: argument => `permanently delete the image ${String(argument.type)}${argument.name ? ` ${argument.name}` : ""} of ${describeImageOwner(argument)}`,
        run: async function (argument, actor) {
            const owner = getImageOwner(argument);
            const name = typeof argument.name === "string" && argument.name ? argument.name : undefined;
            return { ...owner, media: await deleteItemImage({ ...owner, type: String(argument.type), name, deleted_by: actor.uuid }) };
        }
    }
];

const tagTool: AiToolDefinition[] = [
    {
        name: "list_tags",
        description: "Lists the tags of pages, posts and articles with uuid and name.",
        parameters: { type: "object", properties: {} },
        resource: "tag",
        action: "read",
        run: () => (core.cache.core.get<Tag>("tag") ?? []).map(item => ({ uuid: item.uuid, name: item.name, slug: item.slug }))
    }
];

export const coreTool: AiToolDefinition[] = [
    ...siteTool("page", { one: "page", many: "pages" }),
    ...siteTool("post", { one: "post", many: "posts" }),
    ...tagTool,
    ...itemTool,
    ...imageTool
].map(item => ({ ...item, source: "core" }));
