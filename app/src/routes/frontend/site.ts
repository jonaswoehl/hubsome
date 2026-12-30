import type {
    ResourceIdentifier,
    Site,
    Slug,
    Token,
    HTTPRequest,
    HTTPResponse,
    Article,
    Business,
    Member,
    SharedTemplate,
    Resource,
    Page,
    Post,
    SessionCache,
    ResourceTable,
    ResourceBase,
    SessionIssuer
} from "@types";

import express from "express";
const router = express.Router();

import { Status } from "@src/scripts/shared/status.js";
import core from "@src/scripts/core/index.js";
import route from "@src/scripts/route/index.js";
import shared from "@src/scripts/shared/index.js";
import theme from "@src/scripts/theme/index.js";
import { getRenderingSiteLayout } from "@src/scripts/theme/active.js";
import hook from "@src/scripts/hook/index.js";
import { getSessionSlot } from "@src/scripts/session/member-template.js";
import { isPrivateLocked } from "@src/scripts/session/private.js";
import { isOpen as isSignupOpen } from "@src/scripts/session/signup.js";
import { getResourceUrl } from "@src/scripts/route/site.js";
import { getDefault } from "@src/scripts/locale/shared.js";
import { getMethod, getUrlPrefix } from "@src/scripts/locale/request.js";
import { withoutUnpublishedTag } from "@src/scripts/shared/tag.js";
import { isItemPublished } from "@src/scripts/shared/visibility.js";
import { applyContentPreview, getContentPreview } from "@src/scripts/editor/preview.js";
import { getItemPreview } from "@src/scripts/editor/item-preview.js";
import { getPartialPreview } from "@src/scripts/template/preview.js";
import { renderTemplateError } from "@src/scripts/template/render.js";
import { editorCardMarker } from "@src/scripts/shared/convert.js";
import { getErrorMessage } from "@src/scripts/shared/status.js";

/**
 * assigns custom slugs to their according resource/alias
 */
export const aliasMap: Map<Slug, ResourceIdentifier> = new Map();

/**
 * map of all slugs of pages and posts and the according resource data
 */
export const siteMap: Map<Slug, Site> = new Map();

/**
 * initializes the alias map object and extends all applicable resource datasets with an url property
 */
export function rebuildAliasMap() {
    aliasMap.clear();
    const resourcesToProcess = ["article", "business", "member"];
    for (const resource of resourcesToProcess) {
        for (const item of core.cache.core.get<SharedTemplate>(resource) ??
            []) {
            if (!item.slug || !item.page_uuid) {
                continue;
            }
            aliasMap.set(item.slug, resource);
            try {
                item.url = getResourceUrl({
                    slug: item.slug,
                    page_uuid: item.page_uuid
                });
            } catch (error) {}
        }
    }
    for (const resource of core.cache.core.get<Resource>("resource") ?? []) {
        for (const resourceItem of core.cache.core.get<SharedTemplate>(
            resource.code
        ) ?? []) {
            if (!resourceItem.slug || !resourceItem.page_uuid) {
                continue;
            }
            aliasMap.set(resourceItem.slug, resource.code);
            try {
                resourceItem.url = getResourceUrl({
                    slug: resourceItem.slug,
                    page_uuid: resourceItem.page_uuid
                });
            } catch (error) {}
        }
    }
}

/**
 * intializes the sitemap map object
 */
export function rebuildSiteMap() {
    siteMap.clear();
    for (const resource of ["page", "post"]) {
        for (const resourceData of core.cache.core.get<Page | Post>(resource) ??
            []) {
            siteMap.set(resourceData.slug, resourceData);
        }
    }
}

/**
 * checks if the frontend was set to private mode via the backend
 */
async function accessIsPrivate(req: HTTPRequest, res: HTTPResponse): Promise<boolean> {
    if (!isPrivateLocked(res.locals.session)) {
        return false;
    }
    if (!core.cache.theme.get("view")?.includes("private")) {
        throw `mising 'private' view`;
    }
    res.locals.inject = {
        header: route.inject.getSiteHeader(undefined, null, req.sessionID),
        footer: await route.inject.getSiteFooter(null, req.sessionID, res.locals.connection.client_uuid)
    };
    // for the crawlers that do not ask for robots.txt
    res.set("X-Robots-Tag", "noindex, nofollow");
    return true;
}

/**
 * a preview token past its expiry date - the schedule deletes it within a minute, the cache may still hold it
 */
function isExpired(item: Token): boolean {
    return !!item.expires_at && new Date(item.expires_at).getTime() <= Date.now();
}

/**
 * checks, wether the request contains generally valid preview credentials
 */
function isPreviewAccess(req: HTTPRequest): boolean {
    if (!req.query["@hubsome-preview"]) {
        return false;
    }
    const tokens: Token[] = core.cache.core.get("token");
    if (
        !tokens?.some(function (item) {
            return (
                item.type === "preview" &&
                item.token === req.query["@hubsome-preview"] &&
                !isExpired(item)
            );
        })
    ) {
        return false;
    }
    return true;
}

/**
 * checks, wether the already validated preview credentials match the requested site
 */
function isValidPreviewAccess(siteData: Site, req: HTTPRequest): boolean {
    const tokens: Token[] = core.cache.core.get("token");
    return tokens?.some(function (item) {
        return (
            req.query["@hubsome-preview"] === item.token &&
            item.type === "preview" &&
            item.resource === siteData._resource &&
            item.resource_uuid === siteData.uuid &&
            !isExpired(item)
        );
    });
}

type PrivateRenderingOptions = {
    layout: "private" | "default";
    title: string;
};

function getPrivateRenderingOptions(): PrivateRenderingOptions {
    return {
        layout: core.cache.theme.get("layout")?.includes("private")
            ? "private"
            : "default",
        title: "Privat"
    };
}

router.get("/{*path}", async function (req: HTTPRequest, res: HTTPResponse) {
    // of this request - the context is shared by the requests of a session, and another one may set its own meanwhile
    const { connection } = res.locals;
    const localeAssigned = connection.request.locale;
    if (!localeAssigned) {
        throw "no locale assigned";
    }
    const routeItem = shared.slug.getRouteItem(
        shared.path.getWildcardPath(req),
        getMethod() === "parameter" ? localeAssigned : null
    );
    let { slug, param, valid } = shared.slug.extractFromRouteItem(routeItem);
    switch (slug) {
        case "index":
            return res.redirect(getUrlPrefix(localeAssigned) || "/");
        case null:
            slug = "index";
            // only the address of the language itself is the start page - any other address that names
            // no page stays invalid and gets the status page
            if (!routeItem) {
                valid = true;
            }
            break;
    }
    const resourceAliasSaved: SharedTemplate | null = (() => {
        const sessionCache = core.cache.session.get(req.sessionID, "frontend");
        if (!sessionCache) {
            return null;
        }
        const aliasResource = aliasMap.get(slug);
        if (!aliasResource) {
            return null;
        }
        return (
            (sessionCache[aliasResource as Exclude<ResourceTable, "theme">]?.find((item) => {
                return item.slug === slug;
            }) as SharedTemplate) ?? null
        );
    })();
    // the values of the fields of the item, as a user of the backend tries them out in its preview - only their
    // session has them, and only if they may edit the item, so it shows the item like a preview token does
    const itemPreview = resourceAliasSaved
        ? getItemPreview(res.locals.session.id, req.query, aliasMap.get(slug)!, resourceAliasSaved.uuid)
        : null;
    const resourceAlias: SharedTemplate | null = resourceAliasSaved && itemPreview
        ? { ...resourceAliasSaved, ...itemPreview }
        : resourceAliasSaved;
    // the partial whose draft a user of the backend tries out in its preview - only their session has it. the page is
    // one a visitor may open anyway, also in the private mode, as the user edits the website behind it
    const partialPreview = await getPartialPreview(res.locals.session.id, req.query, { text: req.get("sec-fetch-dest") === "iframe" });
    if (partialPreview) {
        // a draft, kept by no cache - and another page for the iframe than for a tab
        res.set("Cache-Control", "no-store");
        res.vary("Sec-Fetch-Dest");
    }
    let isAliasCall = false;
    try {
        if (!valid) {
            // the request had a slug, but it was invalid
            // the requested path rather than the slug, which is `index` for every address without a page
            throw new Status(404, null, `no page for ${req.originalUrl.split("?")[0]}`);
        }
        connection.request.param = param;
        // initialize the variable that will hold the compiled html to be insertend in the {{{content}}} block in the view
        try {
            const previewAccess = isPreviewAccess(req);
            if (resourceAlias) {
                if (!previewAccess && !itemPreview && !isItemPublished(resourceAlias)) {
                    throw new Status(403);
                }
                if (!resourceAlias.page_uuid) {
                    throw new Status(
                        404,
                        null,
                        "no render template uuid defined"
                    );
                }
                isAliasCall = true;
                const renderPageData = core.cache.core.getResourceByKey<Page>(
                    "page",
                    "uuid",
                    resourceAlias.page_uuid
                );
                slug = renderPageData.slug;
            }
            const siteData = siteMap.get(slug);
            if (!siteData) {
                throw new Status(
                    404,
                    null,
                    `slug ${slug} not existing in internal sitemap`
                );
            }
            // the content of the editor of the item, as a user of the backend tries it out in its preview - only their
            // session has it, and only if they may edit the item, so it shows the item like a preview token does. the
            // page of an item is its render template: a draft of that page shows on the pages of its items as well
            const contentPreview = getContentPreview(res.locals.session.id, req.query, siteData);
            const validPreviewAccess = !!contentPreview || !!itemPreview || isValidPreviewAccess(siteData, req);
            if (!validPreviewAccess) {
                // check the necessary permissions and re-route if necessary
                if (processPermission(siteData)) {
                    return;
                }
            }
            // check if the page belongs to a collection and re-route if necessary
            if (processCollection(siteData)) {
                return;
            }
            // render the page to the client
            const sessionCache = core.cache.session.get(
                res.locals.session.id,
                "frontend"
            );
            if (!sessionCache) {
                throw "";
            }
            if (!sessionCache.session.issuer?.frontend?.resource) {
                throw "";
            }
            let siteDataForIssuer = (
                sessionCache?.session.signin?.frontend && !validPreviewAccess
                    ? sessionCache.session[
                          getSessionSlot(sessionCache.session.issuer.frontend.resource)
                      ]
                    : sessionCache
            )?.[siteData._resource].find(function (item: Site) {
                return item.slug === slug;
            });
            if (!siteDataForIssuer) {
                if (!validPreviewAccess) {
                    throw new Status(403);
                }
                // a preview shows the page although the context of the visitor leaves it out (e.g. restricted)
                siteDataForIssuer = siteData;
            }
            if (
                (res.locals.session.locale &&
                    res.locals.session.locale !== localeAssigned) ||
                getDefault() !== localeAssigned
            ) {
                siteDataForIssuer = core.cache.core
                    .get<SharedTemplate>(siteData._resource, localeAssigned)
                    .find(function (item) {
                        return item.slug === slug;
                    });
            }
            // the draft is the content in the default language - the translations are those of the saved content
            if (contentPreview && localeAssigned === getDefault()) {
                // the iframe of the backend (as the browser tells) takes the marks of the texts out - a tab of its own gets none
                siteDataForIssuer = await applyContentPreview(siteDataForIssuer, contentPreview, { text: req.get("sec-fetch-dest") === "iframe" });
                // a draft, kept by no cache - and another page for the iframe than for a tab
                res.set("Cache-Control", "no-store");
                res.vary("Sec-Fetch-Dest");
            }
            if (itemPreview) {
                // a draft, kept by no cache
                res.set("Cache-Control", "no-store");
            }
            res.locals.connection = connection;
            // before the page is set as the one of the request - the private view (e.g. its title) tells nothing of it
            if (!validPreviewAccess && !partialPreview && await accessIsPrivate(req, res)) {
                return res.render("private", getPrivateRenderingOptions());
            }
            connection.request.resource =
                siteDataForIssuer._resource;
            connection.request.resource_uuid =
                siteDataForIssuer.uuid;
            connection.request.resource_slug =
                siteDataForIssuer.slug;
            connection.request.resource_alias = resourceAlias;
            connection.request.site = withoutUnpublishedTag(siteDataForIssuer);
            return renderSite(siteDataForIssuer);
        } catch (error) {
            throw error;
        }

        /**
         * checks with a given page or post dataset, if within the scope of the current request the requester has permission to access the site;
         * returns true, if the request was already answered with a redirect to the signin page
         */
        function processPermission(siteData: Site): boolean {
            if (!siteData.published) {
                throw new Status(404, null, "site not published");
            }
            // the signup page while nobody may sign up: the signin instead, with what the query carries for it (e.g.
            // `client` of an app) - but not the token of a signup mail
            if (siteData.slug === "signup" && !isSignupOpen()) {
                const query = new URLSearchParams(req.query as Record<string, string>);
                query.delete("token");
                const queryString = query.toString();
                const signin = `${getUrlPrefix(localeAssigned)}/signin`;
                res.redirect(queryString ? `${signin}?${queryString}` : signin);
                return true;
            }
            if (!res.locals.session.issuer?.frontend?.resource) {
                throw "";
            }
            const issuerData = core.cache.core.getResourceByKey<ResourceBase>(
                res.locals.session.issuer?.frontend?.resource,
                "uuid",
                res.locals.session.issuer?.frontend?.uuid
            );
            const passesPolicy = hook["policy/verify"](siteData, issuerData);
            // a site guarded by a policy (its own or one of its collections) that needs a signin anyway
            // sends a visitor who is not signed in to the signin rather than refusing them right away
            if (!passesPolicy && !(siteData.restricted && !req.session.signin?.frontend)) {
                throw new Status(403);
            }
            if (!siteData.restricted) {
                return false;
            }
            // check if the member is already signed in by checking the session store
            if (req.session.signin?.frontend) {
                return false;
            }
            // check if a signin page is registered in the database
            if (!siteMap.has("signin")) {
                throw new Status(
                    404,
                    null,
                    "signin site not found in internal sitemap"
                );
            }
            // the signin site itself always needs to be renderable, even if it is flagged as restricted,
            // otherwise the redirect below would point to the requested site itself and cause a redirect loop
            if (slug === "signin") {
                return false;
            }
            // redirecting to dedicated signin page
            const prefix = getUrlPrefix(localeAssigned);
            let redirectString = `${prefix}/signin`;
            if (req.originalUrl !== (prefix || "/")) {
                redirectString += `?redirect=${encodeURIComponent(
                    req.originalUrl
                )}`;
                // the page opens again once the session is signed in, however it signs in
                req.session.signin_return = { 
                    path: req.originalUrl, 
                    created_at: Date.now() 
                };
            }
            res.redirect(redirectString);
            return true;
        }

        /**
         * shared function for redirecting to the appropriate collection, if applicable;
         * returns true, if the request was already answered with a redirect
         */
        function processCollection(siteData: Site): boolean {
            // evaluate wether there are any collections to process
            // to prevent infinite loops, make sure that a collection redirect is only done
            if (routeItem && routeItem.length <= 1) {
                // resolve the actual page url including possible collections
                const url = isAliasCall && resourceAlias?.slug && resourceAlias.page_uuid
                    ? getResourceUrl({ slug: resourceAlias.slug, page_uuid: resourceAlias.page_uuid }, localeAssigned)
                    : route.site.getUrl(siteData, localeAssigned);
                const requested = `/${shared.path.getWildcardPath(req).split("/").filter(Boolean).join("/")}`;
                if (url !== requested) {
                    const query = new URLSearchParams(req.query as Record<string, string>).toString();
                    res.redirect(query ? `${url}?${query}` : url);
                    return true;
                }
            }
            return false;
        }
    } catch (error) {
        res.locals.connection = connection;
        if (!partialPreview && await accessIsPrivate(req, res)) {
            return res.render("private", getPrivateRenderingOptions());
        }
        const statusSiteData = core.cache.core.getResourceByKey<Page>(
            "page",
            "slug",
            "status"
        );
        return await renderSite(statusSiteData, {
            status: error
        });
    }

    /**
     * shared function for rendering a page using the data from the database
     */
    async function renderSite(siteData: Site, context?: any): Promise<void> {
        res.locals.connection = connection;
        res.locals.inject = {
            header: route.inject.getSiteHeader(siteData, resourceAlias, req.sessionID),
            footer: await route.inject.getSiteFooter(siteData, req.sessionID, connection.client_uuid)
        };
        core.cache.session.set(req.sessionID, res.locals, "frontend");

        return res.render(
            theme.active.getRenderingSiteView(siteData),
            {
                layout: getRenderingSiteLayout(siteData),
                slug,
                compile: {
                    content: siteData.html ?? ""
                },
                data: {
                    context: isAliasCall ? resourceAlias : siteData,
                    ...(partialPreview ? { partials: { [partialPreview.code]: partialPreview } } : {})
                },
                ...context
            },
            async function (error, html) {
                if (partialPreview) {
                    return await sendPartialPreview(siteData, error, html ?? "");
                }
                if (error) {
                    const statusSiteData =
                        core.cache.core.getResourceByKey<Page>(
                            "page",
                            "slug",
                            "status"
                        );
                    return await renderSite(statusSiteData, {
                        status: error
                    });
                }
                const statusCode = context?.status?.code;
                return res
                    .status(typeof statusCode === "number" && statusCode >= 400 && statusCode < 600 ? statusCode : 200)
                    .send(html ?? "");
            }
        );
    }

    /**
     * sends the page of the preview of a partial. a page that does not show it (e.g. one a form shows once it is sent)
     * gives way to the partial on its own in the layout of the theme. a partial that can not be rendered shows why
     */
    async function sendPartialPreview(siteData: Site, error: Error | null, html: string): Promise<void> {
        const { code, html: source } = partialPreview!;
        try {
            if (error) {
                throw error;
            }
            const marker = `<!-- ${editorCardMarker} `;
            if (source.includes(marker) && !html.includes(marker)) {
                html = await core.engine.frontend.renderString(`{{> ${code}}}`, { ...res.locals, slug }, {
                    layout: getRenderingSiteLayout(siteData) ?? true,
                    document: true,
                    data: { context: siteData, partials: { [code]: partialPreview } }
                });
            }
            res.send(html);
        } catch (reason) {
            res.type("html").send(renderTemplateError(getErrorMessage(reason)));
        }
    }
});

export default router;
