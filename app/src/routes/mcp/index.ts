import express, { type NextFunction } from "express";
const router = express.Router();

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";
import * as apiShared from "@src/routes/api/shared.js";
import type {
    API,
    APIConfigPermission,
    HTTPRequest,
    HTTPResponse,
    Page,
    PageUpdate,
    Post,
    PostUpdate
} from "@src/types/index.js";

router.use(express.json());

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
        res.locals.session.api = apiData;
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

/**
 * permission check, called per tool once a tool touches a given resource
 */
function assertResourcePermission(
    apiData: API,
    resource: "page" | "post",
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
        excerpt: post.excerpt,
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
        excerpt: post.excerpt,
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
        type: z.enum([
            "html",
            "css",
            "js",
            "markdown",
            "markdown-wysiwyg",
            "mermaid",
            "separator"
        ]),
        data: z.string().nullable().optional(),
        render_template: z.string().nullable().optional()
    })
);

/**
 *  
 */
function registerTools(server: McpServer, apiData: API): void {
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
            const pages = core.cache.core.get<Page>("page") ?? [];
            const filtered = published_only
                ? pages.filter((item) => item.published)
                : pages;
            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(
                            filtered.map(summarizePage),
                            null,
                            2
                        )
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
            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(detailPage(page), null, 2)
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
                        text: JSON.stringify(detailPage(page), null, 2)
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
                        text: JSON.stringify(detailPage(page), null, 2)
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
            let posts = core.cache.core.get<Post>("post") ?? [];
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
                        text: JSON.stringify(posts.map(summarizePost), null, 2)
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
            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(detailPost(post), null, 2)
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
                        text: JSON.stringify(detailPost(post), null, 2)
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
                        text: JSON.stringify(detailPost(post), null, 2)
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
            await hook["post/delete"](uuid);
            return {
                content: [{ type: "text", text: `post ${uuid} deleted` }]
            };
        }
    );
}

async function handleMcpRequest(
    req: HTTPRequest,
    res: HTTPResponse
): Promise<void> {
    try {
        const apiData = res.locals.session.api as API;
        const server = new McpServer({ name: "hubsome", version: "1.0.0" });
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
