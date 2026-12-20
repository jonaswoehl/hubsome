import express, { type NextFunction } from "express";
const router = express.Router();

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";
import * as apiShared from "@src/routes/api/shared.js";
import { filterApiReachable, getApiMember } from "@src/scripts/api/guard.js";
import { runUntrusted } from "@src/scripts/shared/sanitize.js";
import { getEditorCardDefinition, getEditorCardDefinitionAll } from "@src/scripts/editor/editor-card.js";
import { getToolAll, runTool } from "@src/scripts/ai/tool/catalog.js";
import { isBusinessActive } from "@src/scripts/session/member-template.js";
import { getMemberAccess, getMemberAccessResources, isCustomResource, isMemberAccessWritable } from "@src/scripts/member-access/rules.js";
import { isMemberApiResource, memberApi } from "@src/routes/api/member-access.js";
import { toStatus } from "@src/scripts/shared/status.js";
import type {
    API,
    APIConfigPermission,
    AiToolActor,
    Field,
    HTTPRequest,
    HTTPResponse,
    Me,
    Page,
    PageUpdate,
    Post,
    PostUpdate,
    Resource,
    ResourceIdentifier,
    SharedTemplateRaw,
    SharedTemplateUpdate
} from "@src/types/index.js";

/** the name and version the mcp server reports - and its server card */
export const mcpServerInfo = { name: "hubsome", version: config.app.version };


router.use(async (
    req: HTTPRequest,
    res: HTTPResponse,
    next: NextFunction
): Promise<void> => {
    try {
        const apiData = await apiShared.authenticateBearerToken(
            req.headers.authorization
        );
        // TODO: mcp-specific authorization checks
        // a key acting for a member is answered as that member - like the member api, so the member has to exist and
        // be active (see routes/api)
        const member = getApiMember(apiData);
        if (member) {
            const memberItem = core.cache.core.findResourceByKey<{ active?: boolean; business_uuid?: string | null }>(member.resource, "uuid", member.uuid);
            if (!memberItem || memberItem.active === false || !isBusinessActive(member.resource, memberItem)) {
                throw new shared.status.Status(403, `the member the api key acts for (${member.resource} ${member.uuid}) does not exist or is suspended`);
            }
        }
        res.locals.session.api = apiData;
        // a key without admin rights writes no markup of its own
        if (!apiData.config?.access?.admin) {
            return runUntrusted(() => next());
        }
        next();
    } catch (error) {
        res.status(
            error instanceof shared.status.Status ? error.code : 500
        ).json({
            status: "error",
            error: error instanceof shared.status.Status ? error.message : error
        });
    }
});

// read after the key was checked - nobody without one sends a body of the size an import may have
router.use(express.json({ limit: config.app.body_limit }));

/**
 * permission check, called per tool once a tool touches a given resource
 */
function assertResourcePermission(
    apiData: API,
    resource: ResourceIdentifier,
    action: keyof APIConfigPermission
): void {
    const resourceConfig = apiData.config.resource?.[resource];
    if (!resourceConfig?.active) {
        throw `access to resource "${resource}" is not enabled for this API token`;
    }
    if (!resourceConfig.permission?.[action]) {
        throw `this API token has no "${action}" permission for resource "${resource}"`;
    }
}

/**
 * serializes resource data for a tool response, stripped of internal and excluded
 * properties (recursively, including extended resources) to keep the payload small
 */
function stringifyFiltered(apiData: API, resource: ResourceIdentifier, data: unknown): string {
    return JSON.stringify(
        hook["utility/filter-internal-property"](data, apiData, { resource }),
        null,
        2
    );
}

/**
 * an item of a custom resource the api token may act on - within its entity scope and filter query
 */
async function assertItemReachable(apiData: API, resource: ResourceIdentifier, uuid: string): Promise<void> {
    const available = (await hook["api/route/resource/list"](apiData, apiData.uuid, resource)) ?? [];
    if (!available.includes(uuid)) {
        throw `access to resource with uuid ${uuid} denied`;
    }
}

/**
 * 
 */
function summarizePage(page: Page) {
    return {
        uuid: page.uuid,
        slug: page.slug,
        title: page.title,
        description: page.description,
        published: page.published,
        restricted: page.restricted,
        default: page.default,
        url: page.url,
        created_at: page.created_at,
        updated_at: page.updated_at
    };
}

/**
 * 
 */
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
        created_at: page.created_at,
        updated_at: page.updated_at
    };
}

/**
 * 
 */
function mergePageUpdate(
    current: Page,
    overrides: Partial<PageUpdate>,
    updatedBy: string
): PageUpdate {
    return {
        // not overridable
        uuid: current.uuid,
        search_exclude: current.search_exclude,
        sitemap_exclude: current.sitemap_exclude,
        param_allow: current.param_allow,
        updated_by: updatedBy,
        // overridable
        slug: overrides.slug ?? current.slug,
        title: overrides.title ?? current.title,
        description: overrides.description ?? current.description,
        content: overrides.content ?? current.content,
        meta_title: overrides.meta_title ?? current.meta_title,
        meta_description: overrides.meta_description ?? current.meta_description,
        restricted: overrides.restricted ?? current.restricted,
        published: overrides.published ?? current.published,
    };
}

/**
 * 
 */
function summarizePost(post: Post) {
    return {
        uuid: post.uuid,
        slug: post.slug,
        title: post.title,
        excerpt: post.excerpt_html ?? null,
        published: post.published,
        restricted: post.restricted,
        featured: post.featured,
        url: post.url,
        published_at: post.published_at,
        created_at: post.created_at,
        updated_at: post.updated_at
    };
}

/**
 * 
 */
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
 * a page or post the api token may act on, see `getReachableNative`
 */
function assertNativeReachable(apiData: API, resource: "page" | "post", uuid: string): void {
    if (!getReachableNative(apiData, resource).some(item => item.uuid === uuid)) {
        throw `access to ${resource} with uuid ${uuid} denied`;
    }
}

/**
 * 
 */
function resolveSite(resource: "page", uuid?: string, slug?: string): Page
function resolveSite(resource: "post", uuid?: string, slug?: string): Post
function resolveSite<T>(resource: "page" | "post", uuid?: string, slug?: string): T {
    if (!uuid && !slug) {
        throw "either uuid or slug must be provided";
    }
    return uuid
        ? core.cache.core.getResourceByKey<T>(resource, "uuid", uuid)
        : core.cache.core.getResourceByKey<T>(resource, "slug", slug);
}

/**
 * 
 */
function mergePostUpdate(
    current: Post,
    overrides: Partial<PostUpdate>,
    updatedBy: string
): PostUpdate {
    return {
        uuid: current.uuid,
        slug: overrides.slug ?? current.slug,
        title: overrides.title ?? current.title,
        excerpt: overrides.excerpt ?? current.excerpt,
        content: overrides.content ?? current.content,
        meta_title: overrides.meta_title ?? current.meta_title,
        meta_description:
            overrides.meta_description ?? current.meta_description,
        restricted: overrides.restricted ?? current.restricted,
        published: overrides.published ?? current.published,
        featured: overrides.featured ?? current.featured,
        search_exclude: current.search_exclude,
        sitemap_exclude: current.sitemap_exclude,
        param_allow: current.param_allow,
        published_at: overrides.published_at ?? current.published_at,
        updated_by: updatedBy
    };
}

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
 * resource/field builder) that this API token is configured for - built-in resources with dedicated
 * business logic (currently page and post) are registered separately in `registerTools`
 */
function registerCustomResourceTools(server: McpServer, apiData: API): void {
    const resourceAll = core.cache.core.get<Resource>("resource") ?? [];
    for (const resourceDefinition of resourceAll) {
        const resourceCode: ResourceIdentifier = resourceDefinition.code;
        // only expose resources this api token actually has a permission configuration for
        if (!(resourceCode in apiData.config.resource)) {
            continue;
        }
        const toolResourceName = resourceCode.replace(/[^a-zA-Z0-9_-]/g, "_");
        // media field inputs are uploaded, not written as a value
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
                description: `Lists all "${resourceDefinition.name}" (${resourceCode}) entries.`,
                inputSchema: {}
            },
            async () => {
                assertResourcePermission(apiData, resourceCode, "read");
                const available =
                    (await hook["api/route/resource/list"](
                        apiData,
                        apiData.uuid,
                        resourceCode
                    )) ?? [];
                const availableSet = new Set(available);
                const all =
                    core.cache.core.get<SharedTemplateRaw>(
                        resourceCode,
                        null,
                        true
                    ) ?? [];
                const items = all.filter((item) =>
                    availableSet.has(item.uuid)
                );
                return {
                    content: [
                        {
                            type: "text",
                            text: stringifyFiltered(apiData, resourceCode, items)
                        }
                    ]
                };
            }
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
            async ({ uuid, slug }) => {
                assertResourcePermission(apiData, resourceCode, "read");
                if (!uuid && !slug) {
                    throw "either uuid or slug must be provided";
                }
                const item = uuid
                    ? core.cache.core.getResourceByKey<SharedTemplateRaw>(
                          resourceCode,
                          "uuid",
                          uuid,
                          true
                      )
                    : core.cache.core.getResourceByKey<SharedTemplateRaw>(
                          resourceCode,
                          "slug",
                          slug,
                          true
                      );
                await assertItemReachable(apiData, resourceCode, item.uuid);
                return {
                    content: [
                        {
                            type: "text",
                            text: stringifyFiltered(apiData, resourceCode, item)
                        }
                    ]
                };
            }
        );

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
            async (input) => {
                assertResourcePermission(apiData, resourceCode, "create");
                const created = await hook["shared/create"](
                    shared.object.stripUndefined({
                        ...input,
                        created_by: apiData.uuid
                    }),
                    resourceCode
                );
                return {
                    content: [
                        {
                            type: "text",
                            text: stringifyFiltered(apiData, resourceCode, created)
                        }
                    ]
                };
            }
        );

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
            async ({ uuid, ...overrides }) => {
                assertResourcePermission(apiData, resourceCode, "update");
                // like get and delete: within the entity scope and the filter query of the token
                await assertItemReachable(apiData, resourceCode, uuid);
                const current = core.cache.core.getResourceByKey<
                    SharedTemplateRaw & Record<string, any>
                >(resourceCode, "uuid", uuid);
                const updated = await hook["shared/update"](
                    mergeSharedUpdate(
                        current,
                        shared.object.stripUndefined(overrides),
                        fields,
                        apiData.uuid
                    ),
                    resourceCode
                );
                return {
                    content: [
                        {
                            type: "text",
                            text: stringifyFiltered(apiData, resourceCode, updated)
                        }
                    ]
                };
            }
        );

        server.registerTool(
            `delete_${toolResourceName}`,
            {
                title: `Delete ${resourceDefinition.name}`,
                description: `Permanently deletes a "${resourceDefinition.name}" (${resourceCode}) entry.`,
                inputSchema: {
                    uuid: z.string()
                }
            },
            async ({ uuid }) => {
                assertResourcePermission(apiData, resourceCode, "delete");
                await assertItemReachable(apiData, resourceCode, uuid);
                await hook["shared/delete"](uuid, resourceCode);
                return {
                    content: [
                        {
                            type: "text",
                            text: `${resourceCode} ${uuid} deleted`
                        }
                    ]
                };
            }
        );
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
    const can = function (resource: string, action: keyof APIConfigPermission): boolean {
        try {
            assertResourcePermission(apiData, resource, action);
            return Boolean(apiData.config.access.permission?.[action]);
        } catch {
            return false;
        }
    };
    // the answer of a call - a refusal as its status, reason and message, which the sdk would turn into
    // "[object Object]" for a thrown status
    const run = async function (task: () => unknown) {
        try {
            const data = await task();
            return { content: [{ type: "text" as const, text: JSON.stringify(data ?? null, null, 2) }] };
        } catch (error) {
            const status = toStatus(error);
            if (status.code >= 500) {
                console.error("[routes/mcp] a tool of a member failed", error);
            }
            return { isError: true, content: [{ type: "text" as const, text: `${status.code} ${status.reason}: ${status.message}` }] };
        }
    };
    for (const resource of getMemberAccessResources().filter(isMemberApiResource)) {
        const { rule } = getMemberAccess(resource);
        if (!rule?.read || !can(resource, "read")) {
            continue;
        }
        // a write is offered where the hooks can write it, the rule opens it to members and the key allows it
        const writable = function (action: "create" | "update" | "delete"): boolean {
            return isMemberAccessWritable(resource, action) && rule[action] !== undefined && rule[action] !== false && can(resource, action);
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

/**
 *
 */
export function registerTools(server: McpServer, apiData: API): void {
    const member = getApiMember(apiData);
    if (member) {
        registerMemberTools(server, apiData, member);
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
        async ({ published_only }) => {
            assertResourcePermission(apiData, "page", "read");
            const pages = getReachableNative(apiData, "page") as unknown as Page[];
            const filtered = published_only
                ? pages.filter((item) => item.published)
                : pages;
            return {
                content: [
                    {
                        type: "text",
                        text: stringifyFiltered(apiData, "page", filtered.map(summarizePage))
                    }
                ]
            };
        }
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
        async ({ uuid, slug }) => {
            assertResourcePermission(apiData, "page", "read");
            const page = resolveSite("page", uuid, slug);
            assertNativeReachable(apiData, "page", page.uuid);
            return {
                content: [
                    {
                        type: "text",
                        text: stringifyFiltered(apiData, "page", detailPage(page))
                    }
                ]
            };
        }
    );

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
                restricted: z.boolean().optional()
            }
        },
        async (input) => {
            assertResourcePermission(apiData, "page", "create");
            const page = await hook["page/create"](
                shared.object.stripUndefined({
                    ...input,
                    created_by: apiData.uuid
                })
            );
            return {
                content: [
                    {
                        type: "text",
                        text: stringifyFiltered(apiData, "page", detailPage(page))
                    }
                ]
            };
        }
    );

    server.registerTool(
        "update_page",
        {
            title: "Update page",
            description:
                "Updates an existing page. Only the provided fields are changed, everything else is left as is.",
            inputSchema: {
                uuid: z.string(),
                slug: z.string().optional(),
                title: z.string().optional(),
                description: z.string().nullable().optional(),
                content: editorContentSchema.optional(),
                meta_title: z.string().optional(),
                meta_description: z.string().optional(),
                published: z.boolean().optional(),
                restricted: z.boolean().optional()
            }
        },
        async ({ uuid, ...overrides }) => {
            assertResourcePermission(apiData, "page", "update");
            assertNativeReachable(apiData, "page", uuid);
            const current = core.cache.core.getResourceByKey<Page>(
                "page",
                "uuid",
                uuid
            );
            const page = await hook["page/update"](
                mergePageUpdate(
                    current,
                    shared.object.stripUndefined(overrides),
                    apiData.uuid
                )
            );
            return {
                content: [
                    {
                        type: "text",
                        text: stringifyFiltered(apiData, "page", detailPage(page))
                    }
                ]
            };
        }
    );

    server.registerTool(
        "delete_page",
        {
            title: "Delete page",
            description: "Permanently deletes a page.",
            inputSchema: {
                uuid: z.string()
            }
        },
        async ({ uuid }) => {
            assertResourcePermission(apiData, "page", "delete");
            assertNativeReachable(apiData, "page", uuid);
            await hook["page/delete"](uuid);
            return {
                content: [{ type: "text", text: `page ${uuid} deleted` }]
            };
        }
    );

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
        async ({ published_only, featured_only }) => {
            assertResourcePermission(apiData, "post", "read");
            let posts = getReachableNative(apiData, "post") as unknown as Post[];
            if (published_only) {
                posts = posts.filter((item) => item.published);
            }
            if (featured_only) {
                posts = posts.filter((item) => item.featured);
            }
            return {
                content: [
                    {
                        type: "text",
                        text: stringifyFiltered(apiData, "post", posts.map(summarizePost))
                    }
                ]
            };
        }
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
        async ({ uuid, slug }) => {
            assertResourcePermission(apiData, "post", "read");
            const post = resolveSite("post", uuid, slug);
            assertNativeReachable(apiData, "post", post.uuid);
            return {
                content: [
                    {
                        type: "text",
                        text: stringifyFiltered(apiData, "post", detailPost(post))
                    }
                ]
            };
        }
    );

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
                published_at: z.string().nullable().optional()
            }
        },
        async (input) => {
            assertResourcePermission(apiData, "post", "create");
            const post = await hook["post/create"](
                shared.object.stripUndefined({
                    ...input,
                    created_by: apiData.uuid
                })
            );
            return {
                content: [
                    {
                        type: "text",
                        text: stringifyFiltered(apiData, "post", detailPost(post))
                    }
                ]
            };
        }
    );

    server.registerTool(
        "update_post",
        {
            title: "Update post",
            description:
                "Updates an existing post. Only the provided fields are changed, everything else is left as is.",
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
                published_at: z.string().nullable().optional()
            }
        },
        async ({ uuid, ...overrides }) => {
            assertResourcePermission(apiData, "post", "update");
            assertNativeReachable(apiData, "post", uuid);
            const current = core.cache.core.getResourceByKey<Post>(
                "post",
                "uuid",
                uuid
            );
            const post = await hook["post/update"](
                mergePostUpdate(
                    current,
                    shared.object.stripUndefined(overrides),
                    apiData.uuid
                )
            );
            return {
                content: [
                    {
                        type: "text",
                        text: stringifyFiltered(apiData, "post", detailPost(post))
                    }
                ]
            };
        }
    );

    server.registerTool(
        "delete_post",
        {
            title: "Delete post",
            description: "Permanently deletes a post.",
            inputSchema: {
                uuid: z.string()
            }
        },
        async ({ uuid }) => {
            assertResourcePermission(apiData, "post", "delete");
            assertNativeReachable(apiData, "post", uuid);
            await hook["post/delete"](uuid);
            return {
                content: [{ type: "text", text: `post ${uuid} deleted` }]
            };
        }
    );

    registerCustomResourceTools(server, apiData);
    registerCatalogTools(server, apiData);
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
            try {
                assertResourcePermission(apiData, resource, action);
                return true;
            } catch {
                return false;
            }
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
                    const result = await runTool(tool, input ?? {}, actor);
                    return {
                        content: [{ type: "text" as const, text: typeof result === "string" ? result : JSON.stringify(result ?? null, null, 2) }]
                    };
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
                error: error instanceof Error ? error.message : error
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
