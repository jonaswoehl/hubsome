import express, { type NextFunction } from "express";
const router = express.Router();

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import { withoutEditorCardAssetData } from "@src/scripts/editor/card-asset.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";
import * as apiShared from "@src/routes/api/shared.js";
import { apiRateLimit, apiSpeedLimit } from "@src/routes/api/rate-limit.js";
import { assertApiFieldWritable, assertApiResourceAccess, assertResourceListed, filterApiReachable, getApiMember, toApiItem } from "@src/scripts/api/guard.js";
import { deleteItemImage, getCoverPath, getImageType, getItemImage, imageListDescription, imageSourceDescription, imageTypeDescription, listAssetImage, listItemImage, setItemImage } from "@src/scripts/file/item-image.js";
import { runUntrusted } from "@src/scripts/shared/sanitize.js";
import { runWithEventContext } from "@src/scripts/hook/event/context.js";
import { getEditorCardDefinition, getEditorCardDefinitionAll } from "@src/scripts/editor/editor-card.js";
import { getToolAll, runTool } from "@src/scripts/ai/tool/catalog.js";
import { getMemberAccess, getMemberAccessResources, isCustomResource, isMemberAccessWritable } from "@src/scripts/member-access/rules.js";
import { isMemberApiResource, memberApi } from "@src/routes/api/member-access.js";
import { StatusError, toStatus, getErrorMessage } from "@src/scripts/shared/status.js";
import type {
    API,
    APIConfigPermission,
    AiToolActor,
    Field,
    HTTPRequest,
    HTTPResponse,
    Me,
    Page,
    Post,
    Resource,
    ResourceIdentifier,
    SharedTemplateRaw,
    SharedTemplateUpdate,
    Tag
} from "@src/types/index.js";

/** the name and version the mcp server reports - and its server card */
export const mcpServerInfo = { name: "hubsome", version: config.app.version };


// the slow-down of the api, counted per address together with it
router.use(apiSpeedLimit);

/**
 * the key of the request: checked as the api checks it - active, with global Read, and a key acting for a member only
 * while the member can be acted for
 */
router.use(async (
    req: HTTPRequest,
    res: HTTPResponse,
    next: NextFunction
): Promise<void> => {
    try {
        const apiData = await apiShared.authenticateBearerToken(
            req.headers.authorization
        );
        // like /api: without global Read every request of the key is rejected
        apiShared.assertApiRead(apiData);
        // a key acting for a member is answered as that member - like the member api, so the member has to exist and
        // be active (see routes/api)
        const member = apiShared.getApiMemberActive(apiData);
        if (member) {
            res.locals.api_member = member;
        }
        res.locals.session.api = apiData;
        next();
    } catch (error) {
        const status = toStatus(error, 403);
        res.status(status.code).json({
            status: "error",
            error: status.message,
            code: status.reason
        });
    }
});

// the rate limit of the key, counted together with its requests to /api
router.use(apiRateLimit);

// read after the key was checked and counted - nobody without one sends a body of the size an import may have
router.use(express.json({ limit: config.app.body_limit }));

/**
 * an item as a tool answers it: as the api does, but without the styles and scripts of the cards of its html - it is
 * read, not shown
 */
function toMcpItem<T>(apiData: API, code: string, item: T): T {
    return toApiItem(apiData, code, withoutEditorCardAssetData(item));
}

/**
 * what the tools write is recorded with the key - or the member it acts for - as the one who made it, deletes
 * included. a key without admin rights writes no markup of its own
 */
router.use(function (req: HTTPRequest, res: HTTPResponse, next: NextFunction): void {
    const apiData = res.locals.session.api as API;
    const createdBy = res.locals.api_member?.uuid ?? apiData.uuid;
    runWithEventContext({ created_by: createdBy }, function () {
        if (!apiData.config?.access?.admin) {
            return runUntrusted(() => next());
        }
        next();
    });
});

/**
 * whether the api key may run the action on the resource - globally and on the resource, see `assertApiResourceAccess`.
 * a tool of an action the key may not run is not offered
 */
function can(apiData: API, resource: ResourceIdentifier, action: keyof APIConfigPermission): boolean {
    try {
        assertApiResourceAccess(apiData, resource, action);
        return true;
    } catch {
        return false;
    }
}

/**
 * the answer of a tool: its data as json, or a refusal as its status, reason and message - which the sdk would turn
 * into "[object Object]" for a thrown status
 */
async function run(task: () => unknown) {
    try {
        const data = await task();
        return { content: [{ type: "text" as const, text: typeof data === "string" ? data : JSON.stringify(data ?? null, null, 2) }] };
    } catch (error) {
        const status = toStatus(error);
        if (status.code >= 500) {
            console.error("[routes/mcp] a tool failed", error);
        }
        return { isError: true, content: [{ type: "text" as const, text: `${status.code} ${status.reason}: ${status.message}` }] };
    }
}

/**
 * an item of a custom resource the api token may act on - within its entity scope and filter query. one it does not
 * reach is not found, as in the api
 */
async function getItemReachable(apiData: API, resource: ResourceIdentifier, key: "uuid" | "slug", value: string): Promise<SharedTemplateRaw> {
    const item = core.cache.core.findResourceByKey<SharedTemplateRaw>(resource, key, value, true);
    if (!item) {
        throw new StatusError(404, "not_found", `${resource} ${value} not found`);
    }
    await assertResourceListed(apiData, resource, item.uuid, value);
    return item;
}

function summarizePage(page: Page) {
    return {
        uuid: page.uuid,
        slug: page.slug,
        title: page.title,
        description: page.description,
        published: page.published,
        restricted: page.restricted,
        default: page.default,
        cover: getCoverPath("page", page.uuid),
        url: page.url,
        created_at: page.created_at,
        updated_at: page.updated_at
    };
}

function detailPage(page: Page) {
    return {
        uuid: page.uuid,
        slug: page.slug,
        title: page.title,
        description: page.description,
        content: page.content,
        meta_title: page.meta_title,
        meta_description: page.meta_description,
        published: page.published,
        restricted: page.restricted,
        default: page.default,
        search_exclude: page.search_exclude,
        sitemap_exclude: page.sitemap_exclude,
        param_allow: page.param_allow,
        url: page.url,
        tag: page.tag,
        collection: page.collection,
        media: getItemImage("page", page.uuid),
        created_at: page.created_at,
        updated_at: page.updated_at
    };
}

function summarizePost(post: Post) {
    return {
        uuid: post.uuid,
        slug: post.slug,
        title: post.title,
        excerpt: post.excerpt_html ?? null,
        published: post.published,
        restricted: post.restricted,
        featured: post.featured,
        cover: getCoverPath("post", post.uuid),
        url: post.url,
        published_at: post.published_at,
        created_at: post.created_at,
        updated_at: post.updated_at
    };
}

function detailPost(post: Post) {
    return {
        uuid: post.uuid,
        slug: post.slug,
        title: post.title,
        excerpt: post.excerpt_html ?? null,
        content: post.content,
        meta_title: post.meta_title,
        meta_description: post.meta_description,
        published: post.published,
        restricted: post.restricted,
        featured: post.featured,
        search_exclude: post.search_exclude,
        sitemap_exclude: post.sitemap_exclude,
        param_allow: post.param_allow,
        url: post.url,
        tag: post.tag,
        collection: post.collection,
        author: post.author,
        media: getItemImage("post", post.uuid),
        published_at: post.published_at,
        created_at: post.created_at,
        updated_at: post.updated_at
    };
}

/**
 * the items of a resource of hubsome (page, post) the api token reaches - like its endpoint of the api: within the
 * entity scope and the filter query of the token
 */
function getReachableNative(apiData: API, resource: "page" | "post"): Record<string, unknown>[] {
    const items = core.cache.core.get<Record<string, unknown>>(resource) ?? [];
    return filterApiReachable(apiData, resource, items);
}

/**
 * a page or post the api token may act on, by uuid or slug - see `getReachableNative`. one it does not reach is not
 * found, as in the api
 */
function getNativeReachable(apiData: API, resource: "page", uuid?: string, slug?: string): Page
function getNativeReachable(apiData: API, resource: "post", uuid?: string, slug?: string): Post
function getNativeReachable(apiData: API, resource: "page" | "post", uuid?: string, slug?: string): unknown {
    if (!uuid && !slug) {
        throw new StatusError(400, "identifier_missing", "either uuid or slug must be provided");
    }
    const item = getReachableNative(apiData, resource).find(entry => uuid ? entry.uuid === uuid : entry.slug === slug);
    if (!item) {
        throw new StatusError(404, "not_found", `${resource} ${uuid ?? slug} not found`);
    }
    return item;
}

/**
 * the tags a call sets have to exist - a link to one that does not would be stored without being seen anywhere
 */
function assertTagExists(tag: string[] | undefined): void {
    const missing = tag?.filter(uuid => !core.cache.core.findResourceByKey<Tag>("tag", "uuid", uuid)) ?? [];
    if (missing.length > 0) {
        throw new StatusError(422, "tag_not_found", `no tag with the uuid ${missing.join(", ")} - see list_tags`);
    }
}

const tagSchema = z.array(z.string())
    .describe("the uuids of the tags, see list_tags - replaces the tags of the item, an empty list removes them. left out, the tags stay as they are");

const editorContentSchema = z.array(
    z.object({
        // the cards of hubsome and of the extensions - see `editor-card`
        type: z.string()
            .refine(type => getEditorCardDefinition(type) !== null, { message: "no card of the editor" })
            .describe(`the type of the card: ${getEditorCardDefinitionAll().map(item => item.type).join(", ")} or a card of an extension (<extension>/<name>)`),
        data: z.string().nullable().optional()
            .describe("the text of the card - for a card with fields (image, callout, faq, button, embed, list, section, columns, tabs, the cards of extensions) the json of their values, e.g. {\"src\":\"/media/…\",\"alt\":\"…\"} for an image. a field of type editor holds cards itself, as a list of such blocks: {\"content\":[{\"type\":\"markdown-wysiwyg\",\"data\":\"# Title\"}]} for a section, {\"column\":[{\"content\":[…]},{\"content\":[…]}]} for columns, {\"item\":[{\"question\":\"…\",\"answer\":[{\"type\":\"markdown-wysiwyg\",\"data\":\"…\"}]}]} for a faq"),
        render_template: z.string().nullable().optional()
    })
);

/**
 * builds a zod schema for a single custom field of a custom resource, based on its `type`.
 * in "create" mode a `required` field is mandatory, in "update" mode every field is optional
 * since only the provided fields are changed
 */
function buildFieldInputSchema(
    field: Field,
    mode: "create" | "update"
): z.ZodTypeAny {
    let schema: z.ZodTypeAny;
    switch (field.type) {
        case "decimal":
        case "decimal_precise":
            schema = z.number();
            break;
        case "integer":
            schema = z.number().int();
            break;
        case "boolean":
            schema = z.boolean();
            break;
        case "multi_select":
            // either a plain array of target resource uuids, or `{ uuid, data }` objects carrying per-link config
            schema = z.array(
                z.union([
                    z.string(),
                    z.object({
                        uuid: z.string(),
                        data: z.record(z.string(), z.any()).nullable().optional()
                    })
                ])
            );
            break;
        case "select":
            schema =
                field.source_option && field.source_option.length > 0
                    ? z.enum(field.source_option as [string, ...string[]])
                    : z.string();
            break;
        default:
            // text, html, variable, select_custom, media, file, date, color
            schema = z.string();
            break;
    }
    const descriptionParts = [
        field.description,
        field.type === "date" ? "a date and time, ISO 8601" : null,
        field.source_resource
            ? `references resource "${field.source_resource}" by uuid`
            : null
    ].filter((item): item is string => Boolean(item));
    if (descriptionParts.length > 0) {
        schema = schema.describe(descriptionParts.join(" - "));
    }
    return mode === "create" && field.required
        ? schema
        : schema.nullable().optional();
}

/**
 * the base, non-custom-field input props shared by every custom resource, mirroring `SharedTemplateInsert`/`SharedTemplateUpdate`
 */
function buildSharedBaseInputSchema() {
    return {
        slug: z.string().nullable().optional(),
        page_uuid: z.string().nullable().optional(),
        sitemap_exclude: z.boolean().optional(),
        published: z.boolean().optional()
    };
}

/**
 * merges overrides onto a custom resource's current data, the same way `mergePageUpdate`/`mergePostUpdate` do for the built-ins -
 * `hook["shared/update"]` does not merge with the current row itself, so omitted properties would otherwise be wiped
 */
function mergeSharedUpdate(
    current: SharedTemplateRaw & Record<string, any>,
    overrides: Record<string, any>,
    fields: Field[],
    updatedBy: string
): SharedTemplateUpdate {
    const merged: Record<string, any> = {
        uuid: current.uuid,
        slug: overrides.slug ?? current.slug,
        page_uuid: overrides.page_uuid ?? current.page_uuid,
        sitemap_exclude: overrides.sitemap_exclude ?? current.sitemap_exclude,
        // `active` on a template whose items are accounts (business) - see getStatusColumn
        published: overrides.published ?? current.published ?? current.active,
        updated_by: updatedBy
    };
    for (const field of fields) {
        if (field.code in overrides) {
            merged[field.code] = overrides[field.code];
            continue;
        }
        // `multi_select` values live in `resource_has_resource`, not a plain column - leaving the
        // key out entirely (instead of forwarding a reconstructed value) keeps existing links untouched
        if (field.type !== "multi_select") {
            merged[field.code] = current[field.code];
        }
    }
    return merged as SharedTemplateUpdate;
}

/**
 * registers list/get/create/update/delete tools for every custom resource (built through the admin UI's
 * resource/field builder) the api token may act on - each tool only where the key has the permission of its action,
 * globally and on the resource. built-in resources with dedicated business logic (currently page and post) are
 * registered separately in `registerTools`
 */
function registerCustomResourceTools(server: McpServer, apiData: API): void {
    const resourceAll = core.cache.core.get<Resource>("resource") ?? [];
    for (const resourceDefinition of resourceAll) {
        const resourceCode: ResourceIdentifier = resourceDefinition.code;
        // a key reads what it writes: without read, nothing of the resource is offered
        if (!can(apiData, resourceCode, "read")) {
            continue;
        }
        const toolResourceName = resourceCode.replace(/[^a-zA-Z0-9_-]/g, "_");
        // images are set with set_item_media, not written as a value
        const fields = (resourceDefinition.field ?? []).filter(
            (item) => !item.api_exclude && !["media", "multi_media"].includes(item.type)
        );
        const fieldInputShapeCreate = Object.fromEntries(
            fields.map((field) => [
                field.code,
                buildFieldInputSchema(field, "create")
            ])
        );
        const fieldInputShapeUpdate = Object.fromEntries(
            fields.map((field) => [
                field.code,
                buildFieldInputSchema(field, "update")
            ])
        );

        server.registerTool(
            `list_${toolResourceName}`,
            {
                title: `List ${resourceDefinition.name}`,
                description: `Lists the "${resourceDefinition.name}" (${resourceCode}) entries, paged: { items, total, more }.`,
                inputSchema: {
                    offset: z.number().int().min(0).optional().describe("the first entry, default 0"),
                    limit: z.number().int().min(1).max(1000).optional().describe("the most entries, default 100")
                }
            },
            async ({ offset = 0, limit = 100 }) => run(async () => {
                assertApiResourceAccess(apiData, resourceCode, "read");
                const available = new Set(
                    (await hook["api/route/resource/list"](apiData, resourceCode)) ?? []
                );
                const items = (core.cache.core.get<SharedTemplateRaw>(resourceCode) ?? [])
                    .filter((item) => available.has(item.uuid));
                return {
                    items: toMcpItem(apiData, resourceCode, items.slice(offset, offset + limit)),
                    total: items.length,
                    more: offset + limit < items.length
                };
            })
        );

        server.registerTool(
            `get_${toolResourceName}`,
            {
                title: `Get ${resourceDefinition.name}`,
                description: `Gets the full data of a single "${resourceDefinition.name}" (${resourceCode}) entry by uuid or slug.`,
                inputSchema: {
                    uuid: z.string().optional(),
                    slug: z.string().optional()
                }
            },
            async ({ uuid, slug }) => run(async () => {
                assertApiResourceAccess(apiData, resourceCode, "read");
                if (!uuid && !slug) {
                    throw new StatusError(400, "identifier_missing", "either uuid or slug must be provided");
                }
                const item = uuid
                    ? await getItemReachable(apiData, resourceCode, "uuid", uuid)
                    : await getItemReachable(apiData, resourceCode, "slug", slug as string);
                // a field of its own may be called media
                return toMcpItem(apiData, resourceCode, { media: getItemImage(resourceCode, item.uuid), ...item });
            })
        );

        if (can(apiData, resourceCode, "create")) {
            server.registerTool(
                `create_${toolResourceName}`,
                {
                    title: `Create ${resourceDefinition.name}`,
                    description: `Creates a new "${resourceDefinition.name}" (${resourceCode}) entry.`,
                    inputSchema: {
                        ...buildSharedBaseInputSchema(),
                        ...fieldInputShapeCreate
                    }
                },
                async (input) => run(async () => {
                    assertApiResourceAccess(apiData, resourceCode, "create");
                    const body = shared.object.stripUndefined(input as Record<string, unknown>);
                    assertApiFieldWritable(resourceCode, body);
                    const created = await hook["shared/create"](
                        { ...body, created_by: apiData.uuid } as Parameters<typeof hook["shared/create"]>[0],
                        resourceCode
                    );
                    return toMcpItem(apiData, resourceCode, created);
                })
            );
        }

        if (can(apiData, resourceCode, "update")) {
            server.registerTool(
                `update_${toolResourceName}`,
                {
                    title: `Update ${resourceDefinition.name}`,
                    description: `Updates an existing "${resourceDefinition.name}" (${resourceCode}) entry. Only the provided fields are changed, everything else is left as is.`,
                    inputSchema: {
                        uuid: z.string(),
                        ...buildSharedBaseInputSchema(),
                        ...fieldInputShapeUpdate
                    }
                },
                async ({ uuid, ...overrides }) => run(async () => {
                    assertApiResourceAccess(apiData, resourceCode, "update");
                    // like get and delete: within the entity scope and the filter query of the token
                    const current = await getItemReachable(apiData, resourceCode, "uuid", uuid);
                    const body = shared.object.stripUndefined(overrides as Record<string, unknown>);
                    assertApiFieldWritable(resourceCode, body);
                    const updated = await hook["shared/update"](
                        mergeSharedUpdate(
                            current as SharedTemplateRaw & Record<string, any>,
                            body,
                            fields,
                            apiData.uuid
                        ),
                        resourceCode
                    );
                    return toMcpItem(apiData, resourceCode, updated);
                })
            );
        }

        if (can(apiData, resourceCode, "delete")) {
            server.registerTool(
                `delete_${toolResourceName}`,
                {
                    title: `Delete ${resourceDefinition.name}`,
                    description: `Permanently deletes a "${resourceDefinition.name}" (${resourceCode}) entry.`,
                    inputSchema: {
                        uuid: z.string()
                    }
                },
                async ({ uuid }) => run(async () => {
                    assertApiResourceAccess(apiData, resourceCode, "delete");
                    await getItemReachable(apiData, resourceCode, "uuid", uuid);
                    await hook["shared/delete"](uuid, resourceCode);
                    return `${resourceCode} ${uuid} deleted`;
                })
            );
        }
    }
}

// ----------
// a key acting for a member
// ----------

/**
 * the tools of a key acting for a member (`resource`, `resource_uuid` of the key, see `getApiMember`): the resources
 * the member access rules open to the member, each with the actions the rules and the key both allow. every call goes
 * through the same functions as the member api (`memberApi`): what the member may read, create, change and delete,
 * which fields, the relations they write, the validators of the extensions - and of that only what the key reaches.
 * pages, posts and the tools of extensions are not offered: they would act as the key, not as the member
 */
function registerMemberTools(server: McpServer, apiData: API, member: Me): void {
    for (const resource of getMemberAccessResources().filter(isMemberApiResource)) {
        const { rule } = getMemberAccess(resource);
        if (!rule?.read || !can(apiData, resource, "read")) {
            continue;
        }
        // a write is offered where the hooks can write it, the rule opens it to members and the key allows it
        const writable = function (action: "create" | "update" | "delete"): boolean {
            return isMemberAccessWritable(resource, action) && rule[action] !== undefined && rule[action] !== false && can(apiData, resource, action);
        };
        const toolResourceName = resource.replace(/[^a-zA-Z0-9_-]/g, "_");
        const definition = isCustomResource(resource)
            ? core.cache.core.findResourceByKey<Resource>("resource", "code", resource)
            : null;
        const name = definition?.name ?? resource;
        // the fields of a custom resource as parameters - a resource of hubsome (e.g. member) takes its fields as `data`
        const fields = (definition?.field ?? []).filter(
            (item) => !item.api_exclude && !["media", "multi_media"].includes(item.type)
        );
        const inputShape = function (mode: "create" | "update"): Record<string, z.ZodTypeAny> {
            if (!definition) {
                return { data: z.record(z.string(), z.any()).describe(`the fields of ${resource} to write`) };
            }
            return {
                ...buildSharedBaseInputSchema(),
                ...Object.fromEntries(fields.map((field) => [field.code, buildFieldInputSchema(field, mode)]))
            };
        };
        const toBody = function (input: Record<string, any>): Record<string, unknown> {
            const { data, ...rest } = input;
            return shared.object.stripUndefined(definition ? rest : { ...(data ?? {}) });
        };

        server.registerTool(
            `list_${toolResourceName}`,
            {
                title: `List ${name}`,
                description: `Lists the "${name}" (${resource}) entries the member may see, paged: { items, total, more }.`,
                inputSchema: {
                    offset: z.number().int().min(0).optional().describe("the first entry, default 0"),
                    limit: z.number().int().min(1).max(1000).optional().describe("the most entries, default 500"),
                    updated_since: z.string().optional().describe("only entries changed since this iso date")
                }
            },
            async ({ offset, limit, updated_since }) => run(() => memberApi.list(resource, member, shared.object.stripUndefined({ include: "data", offset, limit, updated_since }), apiData))
        );

        server.registerTool(
            `get_${toolResourceName}`,
            {
                title: `Get ${name}`,
                description: `Gets a single "${name}" (${resource}) entry the member may see, by uuid.`,
                inputSchema: { uuid: z.string() }
            },
            async ({ uuid }) => run(() => memberApi.read(resource, uuid, member, apiData))
        );

        if (writable("create")) {
            server.registerTool(
                `create_${toolResourceName}`,
                {
                    title: `Create ${name}`,
                    description: `Creates a "${name}" (${resource}) entry as the member.`,
                    inputSchema: inputShape("create")
                },
                async (input) => run(() => memberApi.create(resource, toBody(input), member, apiData))
            );
        }

        if (writable("update")) {
            server.registerTool(
                `update_${toolResourceName}`,
                {
                    title: `Update ${name}`,
                    description: `Updates a "${name}" (${resource}) entry as the member. Only the provided fields are changed, everything else is left as is.`,
                    inputSchema: { uuid: z.string(), ...inputShape("update") }
                },
                async ({ uuid, ...input }) => run(() => memberApi.update(resource, uuid, toBody(input), member, apiData))
            );
        }

        if (writable("delete")) {
            server.registerTool(
                `delete_${toolResourceName}`,
                {
                    title: `Delete ${name}`,
                    description: `Permanently deletes a "${name}" (${resource}) entry as the member.`,
                    inputSchema: { uuid: z.string() }
                },
                async ({ uuid }) => run(async () => {
                    await memberApi.remove(resource, uuid, member, apiData);
                    return `${resource} ${uuid} deleted`;
                })
            );
        }
    }
}

export function registerTools(server: McpServer, apiData: API): void {
    const member = getApiMember(apiData);
    if (member) {
        registerMemberTools(server, apiData, member);
        return;
    }
    registerPageTools(server, apiData);
    registerPostTools(server, apiData);
    registerTagTools(server, apiData);
    registerCustomResourceTools(server, apiData);
    registerImageTools(server, apiData);
    registerCatalogTools(server, apiData);
}

/**
 * the tools of the pages - each only where the key has the permission of its action, globally and on pages
 */
function registerPageTools(server: McpServer, apiData: API): void {
    // a key reads what it writes: without read, nothing of the pages is offered
    if (!can(apiData, "page", "read")) {
        return;
    }
    server.registerTool(
        "list_pages",
        {
            title: "List pages",
            description:
                "Lists all pages with a short summary (uuid, slug, title, published, restricted, url) of each.",
            inputSchema: {
                published_only: z
                    .boolean()
                    .optional()
                    .describe("only return published pages")
            }
        },
        async ({ published_only }) => run(() => {
            assertApiResourceAccess(apiData, "page", "read");
            const pages = getReachableNative(apiData, "page") as unknown as Page[];
            const filtered = published_only
                ? pages.filter((item) => item.published)
                : pages;
            return toMcpItem(apiData, "page", filtered.map(summarizePage));
        })
    );

    server.registerTool(
        "get_page",
        {
            title: "Get page",
            description:
                "Gets the full content of a single page by uuid or slug.",
            inputSchema: {
                uuid: z.string().optional(),
                slug: z.string().optional()
            }
        },
        async ({ uuid, slug }) => run(() => {
            assertApiResourceAccess(apiData, "page", "read");
            return toMcpItem(apiData, "page", detailPage(getNativeReachable(apiData, "page", uuid, slug)));
        })
    );

    if (can(apiData, "page", "create")) {
        server.registerTool(
            "create_page",
            {
                title: "Create page",
                description: "Creates a new page.",
                inputSchema: {
                    slug: z.string(),
                    title: z.string(),
                    description: z.string().nullable().optional(),
                    content: editorContentSchema.optional(),
                    meta_title: z.string().optional(),
                    meta_description: z.string().optional(),
                    published: z.boolean().optional(),
                    restricted: z.boolean().optional(),
                    tag: tagSchema.optional()
                }
            },
            async ({ tag, ...input }) => run(async () => {
                assertApiResourceAccess(apiData, "page", "create");
                assertTagExists(tag);
                const created = await hook["page/create"](
                    shared.object.stripUndefined({
                        ...input,
                        created_by: apiData.uuid
                    })
                );
                // the hook creates the row only, the links are written by an update
                const page = tag?.length
                    ? await hook["shared/patch"](created.uuid, "page", { tag }, { updated_by: apiData.uuid }) as unknown as Page
                    : created;
                return toMcpItem(apiData, "page", detailPage(page));
            })
        );
    }

    if (can(apiData, "page", "update")) {
        server.registerTool(
            "update_page",
            {
                title: "Update page",
                description:
                    "Updates an existing page. Only the provided fields are changed, everything else is left as is. The cover is set with set_item_media.",
                inputSchema: {
                    uuid: z.string(),
                    slug: z.string().optional(),
                    title: z.string().optional(),
                    description: z.string().nullable().optional(),
                    content: editorContentSchema.optional(),
                    meta_title: z.string().optional(),
                    meta_description: z.string().optional(),
                    published: z.boolean().optional(),
                    restricted: z.boolean().optional(),
                    tag: tagSchema.optional()
                }
            },
            async ({ uuid, ...overrides }) => run(async () => {
                assertApiResourceAccess(apiData, "page", "update");
                getNativeReachable(apiData, "page", uuid);
                assertTagExists(overrides.tag);
                // carries over what is not given, the links (tags, collections, policies, authors) included
                const page = await hook["shared/patch"](
                    uuid,
                    "page",
                    shared.object.stripUndefined(overrides),
                    { updated_by: apiData.uuid }
                ) as unknown as Page;
                return toMcpItem(apiData, "page", detailPage(page));
            })
        );
    }

    if (can(apiData, "page", "delete")) {
        server.registerTool(
            "delete_page",
            {
                title: "Delete page",
                description: "Permanently deletes a page.",
                inputSchema: {
                    uuid: z.string()
                }
            },
            async ({ uuid }) => run(async () => {
                assertApiResourceAccess(apiData, "page", "delete");
                getNativeReachable(apiData, "page", uuid);
                await hook["page/delete"](uuid);
                return `page ${uuid} deleted`;
            })
        );
    }
}

/**
 * the tools of the posts - each only where the key has the permission of its action, globally and on posts
 */
function registerPostTools(server: McpServer, apiData: API): void {
    if (!can(apiData, "post", "read")) {
        return;
    }
    server.registerTool(
        "list_posts",
        {
            title: "List posts",
            description:
                "Lists all posts with a short summary (uuid, slug, title, published, restricted, featured, url) of each.",
            inputSchema: {
                published_only: z
                    .boolean()
                    .optional()
                    .describe("only return published posts"),
                featured_only: z
                    .boolean()
                    .optional()
                    .describe("only return featured posts")
            }
        },
        async ({ published_only, featured_only }) => run(() => {
            assertApiResourceAccess(apiData, "post", "read");
            let posts = getReachableNative(apiData, "post") as unknown as Post[];
            if (published_only) {
                posts = posts.filter((item) => item.published);
            }
            if (featured_only) {
                posts = posts.filter((item) => item.featured);
            }
            return toMcpItem(apiData, "post", posts.map(summarizePost));
        })
    );

    server.registerTool(
        "get_post",
        {
            title: "Get post",
            description:
                "Gets the full content of a single post by uuid or slug.",
            inputSchema: {
                uuid: z.string().optional(),
                slug: z.string().optional()
            }
        },
        async ({ uuid, slug }) => run(() => {
            assertApiResourceAccess(apiData, "post", "read");
            return toMcpItem(apiData, "post", detailPost(getNativeReachable(apiData, "post", uuid, slug)));
        })
    );

    if (can(apiData, "post", "create")) {
        server.registerTool(
            "create_post",
            {
                title: "Create post",
                description: "Creates a new post.",
                inputSchema: {
                    slug: z.string(),
                    title: z.string(),
                    excerpt: z.string().nullable().optional(),
                    content: editorContentSchema.optional(),
                    meta_title: z.string().optional(),
                    meta_description: z.string().optional(),
                    published: z.boolean().optional(),
                    restricted: z.boolean().optional(),
                    featured: z.boolean().optional(),
                    published_at: z.string().nullable().optional(),
                    tag: tagSchema.optional()
                }
            },
            async ({ tag, ...input }) => run(async () => {
                assertApiResourceAccess(apiData, "post", "create");
                assertTagExists(tag);
                const created = await hook["post/create"](
                    shared.object.stripUndefined({
                        ...input,
                        created_by: apiData.uuid
                    })
                );
                // the hook creates the row only, the links are written by an update
                const post = tag?.length
                    ? await hook["shared/patch"](created.uuid, "post", { tag }, { updated_by: apiData.uuid }) as unknown as Post
                    : created;
                return toMcpItem(apiData, "post", detailPost(post));
            })
        );
    }

    if (can(apiData, "post", "update")) {
        server.registerTool(
            "update_post",
            {
                title: "Update post",
                description:
                    "Updates an existing post. Only the provided fields are changed, everything else is left as is. The cover is set with set_item_media.",
                inputSchema: {
                    uuid: z.string(),
                    slug: z.string().optional(),
                    title: z.string().optional(),
                    excerpt: z.string().nullable().optional(),
                    content: editorContentSchema.optional(),
                    meta_title: z.string().optional(),
                    meta_description: z.string().optional(),
                    published: z.boolean().optional(),
                    restricted: z.boolean().optional(),
                    featured: z.boolean().optional(),
                    published_at: z.string().nullable().optional(),
                    tag: tagSchema.optional()
                }
            },
            async ({ uuid, ...overrides }) => run(async () => {
                assertApiResourceAccess(apiData, "post", "update");
                getNativeReachable(apiData, "post", uuid);
                assertTagExists(overrides.tag);
                // carries over what is not given, the links (tags, collections, policies, authors) included
                const post = await hook["shared/patch"](
                    uuid,
                    "post",
                    shared.object.stripUndefined(overrides),
                    { updated_by: apiData.uuid }
                ) as unknown as Post;
                return toMcpItem(apiData, "post", detailPost(post));
            })
        );
    }

    if (can(apiData, "post", "delete")) {
        server.registerTool(
            "delete_post",
            {
                title: "Delete post",
                description: "Permanently deletes a post.",
                inputSchema: {
                    uuid: z.string()
                }
            },
            async ({ uuid }) => run(async () => {
                assertApiResourceAccess(apiData, "post", "delete");
                getNativeReachable(apiData, "post", uuid);
                await hook["post/delete"](uuid);
                return `post ${uuid} deleted`;
            })
        );
    }
}

/**
 * the tags a page or post can be given - offered where the key may read tags
 */
function registerTagTools(server: McpServer, apiData: API): void {
    if (!can(apiData, "tag", "read")) {
        return;
    }
    server.registerTool(
        "list_tags",
        {
            title: "List tags",
            description: "Lists the tags of pages and posts with uuid, name, slug and whether they are internal - the uuids are what the parameter tag of the pages and posts takes.",
            inputSchema: {}
        },
        async () => run(() => {
            assertApiResourceAccess(apiData, "tag", "read");
            const tag = filterApiReachable(apiData, "tag", core.cache.core.get<Record<string, unknown>>("tag") ?? []) as unknown as Tag[];
            return toMcpItem(apiData, "tag", tag.map(({ uuid, name, slug, internal }) => ({ uuid, name, slug, internal })));
        })
    );
}

/**
 * the tools for the images of the items - the cover of a page or post, the avatar and the media fields of a custom
 * resource. an image is part of its item: listing needs the permission to read it, setting and deleting the one to
 * update it. one tool for all the resources the key has the permission for
 */
function registerImageTools(server: McpServer, apiData: API): void {
    const readable = ["page", "post", ...(core.cache.core.get<Resource>("resource") ?? []).map(item => item.code)]
        .filter(item => can(apiData, item, "read"));
    if (readable.length === 0) {
        return;
    }
    server.registerTool(
        "list_media",
        {
            title: "List media",
            description: `${imageListDescription.tool} Answers { items, total, more }.`,
            inputSchema: {
                resource: z.enum(readable as [string, ...string[]]).optional().describe("only the images of the items of this resource"),
                uuid: z.string().optional().describe(imageListDescription.uuid),
                type: z.string().optional().describe(imageListDescription.type),
                asset: z.boolean().optional().describe(imageListDescription.asset),
                offset: z.number().int().min(0).optional().describe("the first entry, default 0"),
                limit: z.number().int().min(1).max(1000).optional().describe("the most entries, default 100")
            }
        },
        async ({ resource, uuid, type, asset, offset = 0, limit = 100 }) => run(async () => {
            const items = asset
                ? (await listAssetImage()).map(item => ({ path: item }))
                : await listItemImage({ resource, uuid, type }, {
                    resource: readable.filter(item => can(apiData, item, "read")),
                    getReachable: async code => code === "page" || code === "post"
                        ? getReachableNative(apiData, code).map(item => String(item.uuid))
                        : (await hook["api/route/resource/list"](apiData, code)) ?? [],
                    // the property settings of the key may leave out the images, or one type of them
                    toReadable: (code, media) => toMcpItem<{ media?: typeof media }>(apiData, code, { media }).media
                });
            return { items: items.slice(offset, offset + limit), total: items.length, more: offset + limit < items.length };
        })
    );
    const resourceAll = readable.filter(item => can(apiData, item, "update"));
    if (resourceAll.length === 0) {
        return;
    }
    const assertReachable = async function (resource: ResourceIdentifier, uuid: string, action: "read" | "update"): Promise<void> {
        assertApiResourceAccess(apiData, resource, action);
        if (resource === "page") {
            getNativeReachable(apiData, "page", uuid);
        } else if (resource === "post") {
            getNativeReachable(apiData, "post", uuid);
        } else {
            await getItemReachable(apiData, resource, "uuid", uuid);
        }
    };
    // an image is copied from an item the key reaches only
    const isReadable = (resource: ResourceIdentifier, uuid: string) => assertReachable(resource, uuid, "read").then(() => true, () => false);
    const inputSchema = {
        resource: z.enum(resourceAll as [string, ...string[]]).describe("the resource of the item"),
        uuid: z.string().describe("the uuid of the item"),
        type: z.string().describe(`${imageTypeDescription} - ${resourceAll.map(item => `${item}: ${getImageType(item).map(({ type }) => type).join(", ")}`).join("; ")}`)
    };
    const answer = (resource: ResourceIdentifier, uuid: string, media: unknown) => toMcpItem(apiData, resource, { uuid, media });

    server.registerTool(
        "set_item_media",
        {
            title: "Set media",
            description: "Sets a media of an item - an image, e.g. the cover of a post. The one there is is replaced, a multi_media field gets one more. Answers the images of the item.",
            inputSchema: { ...inputSchema, source: z.string().describe(imageSourceDescription) }
        },
        async ({ resource, uuid, type, source }) => run(async () => {
            await assertReachable(resource, uuid, "update");
            return answer(resource, uuid, await setItemImage({ resource, uuid, type, source, created_by: apiData.uuid }, isReadable));
        })
    );

    server.registerTool(
        "delete_item_media",
        {
            title: "Delete media",
            description: "Permanently deletes a media of an item - an image, e.g. the cover of a post. Answers the images that are left.",
            inputSchema: { ...inputSchema, name: z.string().optional().describe("the name of the image, only for a multi_media field - see media of the item") }
        },
        async ({ resource, uuid, type, name }) => run(async () => {
            await assertReachable(resource, uuid, "update");
            return answer(resource, uuid, await deleteItemImage({ resource, uuid, type, name, deleted_by: apiData.uuid }));
        })
    );
}

/**
 * the tools extensions registered for the assistant of the backend and opened to the mcp server as well (`mcp: true`,
 * see hook ai/tool/register) - offered to an api token that may do what the tool does to its resource. the tools of
 * hubsome itself are not taken from the catalog: the ones above are bound to the scope of the token
 */
function registerCatalogTools(server: McpServer, apiData: API): void {
    const actor: AiToolActor = {
        kind: "api",
        uuid: apiData.uuid,
        can: function (resource, action) {
            return can(apiData, resource, action);
        }
    };
    for (const tool of getToolAll()) {
        if (!tool.mcp || tool.source === "core" || tool.resource === "*" || !actor.can(tool.resource, tool.action)) {
            continue;
        }
        // the sdk takes the arguments as zod types - the json schema of the tool is told in their descriptions, the
        // tool validates what it is given itself
        const property = (tool.parameters.properties ?? {}) as Record<string, { description?: string } & Record<string, unknown>>;
        const required = Array.isArray(tool.parameters.required) ? tool.parameters.required as string[] : [];
        const inputSchema = Object.fromEntries(Object.entries(property).map(function ([key, schema]) {
            const type = z.any().describe([schema.description, `json schema: ${JSON.stringify(schema)}`].filter(Boolean).join(" - "));
            return [key, required.includes(key) ? type : type.optional()];
        }));
        try {
            server.registerTool(
                tool.name,
                { title: tool.name, description: tool.description, inputSchema },
                async function (input: Record<string, any>) {
                    return run(() => runTool(tool, input ?? {}, actor));
                }
            );
        } catch (error) {
            // e.g. a name one of the tools above already has
            console.error(`[routes/mcp] unable to register the tool ${tool.name}`, error);
        }
    }
}

async function handleMcpRequest(
    req: HTTPRequest,
    res: HTTPResponse
): Promise<void> {
    try {
        const apiData = res.locals.session.api as API;
        const server = new McpServer(mcpServerInfo);
        registerTools(server, apiData);
        // @ts-ignore - `sessionIdGenerator: undefined` is the SDK's documented way to opt
        // into stateless mode, which conflicts with exactOptionalPropertyTypes
        const transport = new StreamableHTTPServerTransport({
            sessionIdGenerator: undefined,
            enableJsonResponse: true
        });
        res.on("close", function () {
            transport.close();
            server.close();
        });
        // @ts-ignore - the SDK's Transport interface is not exactOptionalPropertyTypes-safe
        await server.connect(transport);
        await transport.handleRequest(req, res, req.body);
    } catch (error) {
        if (!res.headersSent) {
            res.status(500).json({
                status: "error",
                error: getErrorMessage(error)
            });
        }
    }
}

router.post("/", handleMcpRequest);
router.get("/", (req: HTTPRequest, res: HTTPResponse): HTTPResponse => {
    return res.status(405).json({
        status: "error",
        error: "method not allowed, this is a stateless endpoint - use POST"
    });
});
router.delete(
    "/",
    (req: HTTPRequest, res: HTTPResponse): HTTPResponse => {
        return res.status(405).json({
            status: "error",
            error: "method not allowed, this is a stateless endpoint - use POST"
        });
    }
);

export default router;
