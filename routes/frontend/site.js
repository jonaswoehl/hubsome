import express from "express";
const router = express.Router();

import { Status } from "../../scripts/shared/status.js";
import * as core from "../../scripts/core/index.js";
import * as route from "../../scripts/route/index.js";
import * as shared from "../../scripts/shared/index.js";
import * as theme from "../../scripts/theme/index.js";
import { getRenderingSiteLayout } from "../../scripts/theme/active.js";
import hook from "../../scripts/hook/index.js";
import { getResourceUrl } from "../../scripts/route/site.js";
import { getDefault } from "../../scripts/locale/shared.js";

/**
 * assigns custom slugs to their according resource/alias
 * @type {Map<import("@hubsome/types").Slug,import("@hubsome/types").ResourceIdentifier>}
 */
const aliasMap = new Map();

/**
 * map of all slugs of pages and posts and the according resource data
 * @type {Map<import("@hubsome/types").Slug,import("@hubsome/types").Site>}
 */
const siteMap = new Map();

/**
 * initializes the alias map object and extends all applicable resource datasets with an url property
 */
function rebuildAliasMap() {
    aliasMap.clear();
    const resourcesToProcess = ["article", "business", "member"];
    for (const resource of resourcesToProcess) {
        for (const item of core.cache.core.get(resource) ?? []) {
            if (!item.slug || !item.page_uuid) {
                continue;
            }
            aliasMap.set(item.slug, resource);
            try {
                item.url = getResourceUrl(item);
            } catch (error) {}
        }
    }
    for (const resource of core.cache.core.get("resource") ?? []) {
        for (const resourceItem of core.cache.core.get(resource.code) ?? []) {
            if (!resourceItem.slug || !resourceItem.page_uuid) {
                continue;
            }
            aliasMap.set(resourceItem.slug, resource.code);
            try {
                resourceItem.url = getResourceUrl(resourceItem);
            } catch (error) {}
        }
    }
}

/**
 * intializes the sitemap map object
 */
function rebuildSiteMap() {
    siteMap.clear();
    for (const resource of ["page", "post"]) {
        for (const resourceData of core.cache.core.get(resource) ?? []) {
            siteMap.set(resourceData.slug, resourceData);
        }
    }
}

/**
 * checks if the frontend was set to private mode via the backend
 * @param {object} req
 * @param {object} res
 * @returns {boolean} wether or not the private access is active
 */
function accessIsPrivate(req, res) {
    const setting = core.cache.core.get("setting");
    if (
        !setting.core.access.private.active ||
        res.locals.session.signin?.private
    ) {
        return false;
    }
    if (!core.cache.theme.get("view").includes("private")) {
        throw `mising 'private' view`;
    }
    res.locals.inject = {
        header: route.inject.getSiteHeader(),
        footer: route.inject.getSiteFooter(null, req.sessionID)
    };
    return true;
}

/**
 * checks, wether the request contains generally valid preview credentials
 * @param {import("express").Request} req
 * @returns {boolean}
 */
function isPreviewAccess(req) {
    if (!req.query["@hubsome-preview"]) {
        return false;
    }
    const tokens = core.cache.core.get("token");
    if (
        !tokens?.some(function (item) {
            return (
                item.type === "preview" &&
                item.token === req.query["@hubsome-preview"]
            );
        })
    ) {
        return false;
    }
    return true;
}

/**
 * checks, wether the already validated preview credentials match the requested site
 * @param {import("@hubsome/types").Site} siteData
 * @param {import("express").Request} req
 * @returns {boolean}
 */
function isValidPreviewAccess(siteData, req) {
    const tokens = core.cache.core.get("token");
    return tokens?.some(function (item) {
        return (
            req.query["@hubsome-preview"] === item.token &&
            item.resource === siteData._resource &&
            item.resource_uuid === siteData.uuid
        );
    });
}

/**
 * @typedef {object} PrivateRenderingOptions
 * @property {"private" | "default"} layout
 * @property {string} title
 * @returns {PrivateRenderingOptions}
 */
function getPrivateRenderingOptions() {
    return {
        layout: core.cache.theme.get("layout")?.includes("private")
            ? "private"
            : "default",
        title: "Privat"
    };
}

router.get("/*", async function (req, res) {
    const localeAssigned = res.locals.connection.request.locale;
    const routeItem = shared.slug.getRouteItem(req.params["0"], localeAssigned);
    let { slug, param, valid } = shared.slug.extractFromRouteItem(routeItem);
    switch (slug) {
        case "index":
            return res.redirect(`/${localeAssigned}`);
        case null:
            slug = "index";
            valid = true;
            break;
    }
    const resourceAlias =
        core.cache.session
            .get(req.sessionID, "frontend")
            [aliasMap.get(slug)]?.find(function (item) {
                return item.slug === slug;
            }) ?? null;
    let isAliasCall = false;
    try {
        if (!valid) {
            // the request had a slug, but it was invalid
            throw new Status(404, null, `invalid request slug ${slug}`);
        }
        res.locals.connection.request.param = param;
        // initialize the variable that will hold the compiled html to be insertend in the {{{content}}} block in the view
        try {
            const previewAccess = isPreviewAccess(req);
            if (resourceAlias) {
                if (!previewAccess && !resourceAlias.active) {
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
                const renderPageData = core.cache.core.getResourceByKey(
                    "page",
                    "uuid",
                    resourceAlias.page_uuid
                );
                slug = renderPageData.slug;
            }
            if (!siteMap.has(slug)) {
                throw new Status(
                    404,
                    null,
                    `slug ${slug} not existing in internal sitemap`
                );
            }
            const siteData = siteMap.get(slug);
            const validPreviewAccess = isValidPreviewAccess(siteData, req);
            if (!validPreviewAccess) {
                // check the necessary permissions and re-route if necessary
                processPermission(siteData);
            }
            // check if the page belongs to a collection and re-route if necessary
            processCollection(siteData);
            // render the page to the client
            const sessionCache = core.cache.session.get(
                res.locals.session.id,
                "frontend"
            );
            let siteDataForIssuer = (
                sessionCache.session.signin?.frontend && !validPreviewAccess
                    ? sessionCache.session[
                          sessionCache.session.issuer.frontend.resource
                      ]
                    : sessionCache
            )[siteData._resource].find(function (item) {
                return item.slug === slug;
            });
            if (!isValidPreviewAccess && !siteDataForIssuer) {
                throw new Status(403);
            }
            if (
                (res.locals.session.locale &&
                    res.locals.session.locale !== localeAssigned) ||
                getDefault() !== localeAssigned
            ) {
                siteDataForIssuer = core.cache.core
                    .get(siteData._resource, localeAssigned)
                    .find(function (item) {
                        return item.slug === slug;
                    });
            }
            res.locals.connection.request.resource =
                siteDataForIssuer._resource;
            res.locals.connection.request.resource_uuid =
                siteDataForIssuer.uuid;
            res.locals.connection.request.resource_slug =
                siteDataForIssuer.slug;
            res.locals.connection.request.site = siteDataForIssuer;
            const isPrivate = accessIsPrivate(req, res);
            if (!validPreviewAccess && isPrivate) {
                return res.render("private", getPrivateRenderingOptions());
            }
            return renderSite(siteDataForIssuer);
        } catch (error) {
            throw error;
        }

        /**
         * checks with a given page or post dataset, if within the scope of the current request the requester has permission to access the site
         * @param {import("@hubsome/types").Site} siteData
         * @returns a redirect if neccessary
         */
        function processPermission(siteData) {
            if (!siteData.published) {
                throw new Status(404, null, "site not published");
            }
            const passesPolicy = hook["policy/verify"](
                siteData,
                res.locals.session.issuer.frontend
            );
            if (!passesPolicy) {
                throw new Status(403);
            }
            if (!siteData.restricted) {
                return true;
            }
            if (siteData.membership && siteData.membership.length > 0) {
                // check if the business of the member has the appropriate membership to access the site
                if (
                    "member" in req.session &&
                    res.locals.member.business.membership_uuid !== null &&
                    siteData.membership.some(function (item) {
                        return (
                            item.uuid ==
                            res.locals.member.business.membership_uuid
                        );
                    }) == false
                ) {
                    // if the member is not eligible, throw an error
                    throw new Status(403);
                }
            }
            // check if the member is already signed in by checking the session store
            if (req.session.signin?.frontend) {
                return true;
            }
            // check if a signin page is registered in the database
            if (!siteMap.has("signin")) {
                throw new Status(
                    404,
                    null,
                    "signin site not found in internal sitemap"
                );
            }
            // redirecting to dedicated signin page
            if (req.originalUrl !== `/${localeAssigned}/signin`) {
                let redirectString = `/${localeAssigned}/signin`;
                if (req.originalUrl !== `/${localeAssigned}`) {
                    redirectString += `?redirect=${encodeURIComponent(
                        req.originalUrl
                    )}`;
                }
                return res.redirect(redirectString);
            }
        }

        /**
         * shared function for redirecting to the appropriate collection, if applicable
         * @param {import("@hubsome/types").Site} siteData
         * @returns a redirect, if applicable
         */
        function processCollection(siteData) {
            // evaluate wether there are any collections to process
            // to prevent infinite loops, make sure that a collection redirect is only done
            if (routeItem && routeItem.length <= 1) {
                // resolve the actual apge url including possible collections
                let url = route.site.getUrl(siteData, localeAssigned);
                if (isAliasCall) {
                    url = `/${url.split("/").slice(1, -1).join("/")}/${
                        resourceAlias.slug
                    }`;
                }
                // check if the final url contains a collection (2 or more "/")
                if (/\/.*\/.*\//g.test(url)) {
                    if (req.query) {
                        url += "?";
                        for (const key in req.query) {
                            url += `${key}=${req.query[key]}&`;
                        }
                        url = url.replace(/(\&|\?)$/gm, "");
                    }
                    // if a collection was detected, redirect to the proper url
                    return res.redirect(url);
                }
            }
        }
    } catch (error) {
        const isPrivate = accessIsPrivate(req, res);
        if (isPrivate) {
            return res.render("private", getPrivateRenderingOptions());
        }
        const statusSiteData = core.cache.core.getResourceByKey(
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
     * @param {import("@hubsome/types").Site} siteData
     * @param {object} [context]
     * @returns the rendered html to the client via the view engine
     */
    async function renderSite(siteData, context) {
        res.locals.site.current = { ...{ resource: "page" }, ...siteData };
        res.locals.site.request = siteData;
        res.locals.inject = {
            header: route.inject.getSiteHeader(siteData, resourceAlias),
            footer: route.inject.getSiteFooter(siteData, req.sessionID)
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
                    context: isAliasCall ? resourceAlias : siteData
                },
                ...context
            },
            async function (error, html) {
                if (error) {
                    const statusSiteData = core.cache.core.getResourceByKey(
                        "page",
                        "slug",
                        "status"
                    );
                    return await renderSite(statusSiteData, {
                        status: error
                    });
                }
                return res.send(html);
            }
        );
    }
});

export default router;

export { rebuildAliasMap, aliasMap, rebuildSiteMap, siteMap };
