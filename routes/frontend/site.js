// --------------------------------------------------
// node modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import { Status } from "../../scripts/shared/status.js";
import * as core from "../../scripts/core/index.js";
import * as route from "../../scripts/route/index.js";
import * as locale from "../../scripts/locale/index.js";
import * as theme from "../../scripts/theme/index.js";
import { getRenderingSiteLayout } from "../../scripts/theme/active.js";
import hook from "../../scripts/hook/index.js";

function accessIsPrivate(req, res) {
    const setting = core.cache.core.get("setting");
    if (!setting.core.access.private.active || res.locals.session.signin?.private) {
        return false
    }
    if (!core.cache.theme.get("view").includes("private")) {
        throw `mising 'private' view`
    }
    res.locals.inject.header = route.inject.getSiteHeader();
    res.locals.inject.footer = route.inject.getSiteFooter(null, req.sessionID);
    return true
}

function getPrivateRenderingOptions() {
    return {
        layout: core.cache.theme.get("layout")?.includes("private") ? "private" : "default",
        title: "Privat"
    }
}

router.get("/*", async function (req, res) {
    const localeAssigned = res.locals.connection.request.locale;
    const routeItem = route.slug.getRouteItem(req.params["0"], localeAssigned);
    const siteMap = new Map();
    for (const page of core.cache.core.get("page")) {
        siteMap.set(page.slug, page);
    }
    for (const post of core.cache.core.get("post")) {
        siteMap.set(post.slug, post);
    }
    let slug = route.slug.extractFromRouteItem(routeItem);
    // initialize the variable that will hold the compiled html to be insertend in the {{{content}}} block in the view
    try {
        switch (slug) {
            case "index":
                return res.redirect(`/${localeAssigned}`);
            case null:
                slug = "index";
                break;
        };
        if (!siteMap.has(slug)) {
            throw new Status(404)
        };
        const siteData = siteMap.get(slug);
        // check the necessary permissions and re-route if necessary
        processPermission(siteData);
        // check if the page belongs to a collection and re-route if necessary
        processCollection(siteData);
        // render the page to the client
        const sessionCache = core.cache.session.get(res.locals.session.id, "frontend");
        const siteDataForIssuer = sessionCache[siteData._resource].find(function(item) {
            return item.slug === slug
        })
        if (!siteDataForIssuer) {
            throw new Status(403)
        }
        res.locals.connection.request.resource = siteDataForIssuer._resource;
        res.locals.connection.request.resource_uuid = siteDataForIssuer.uuid;
        res.locals.connection.request.resource_slug = siteDataForIssuer.slug;
        const isPrivate = accessIsPrivate(req, res);
        if (isPrivate) {
            return res.render("private", getPrivateRenderingOptions())
        }
        return renderSite(siteDataForIssuer);
    } catch (error) {
        console.log(error)
        const isPrivate = accessIsPrivate(req, res);
        if (isPrivate) {
            return res.render("private", getPrivateRenderingOptions())
        }
        const statusSiteData = core.cache.core.getResourceByKey("page", "slug", "status");
        return await renderSite(statusSiteData, {
            status: error
        })
    }

    /**
     * 
     * @param { object } siteData 
     * @returns 
     */
    function processPermission(siteData) {
        if (!siteData.published) {
            throw new Status(404)
        }
        const passesPolicy = hook["policy/verify"](siteData, res.locals.session.issuer.frontend);
        if (!passesPolicy) {
            throw new Status(403)
        }
        if (!siteData.restricted) {
            return true
        }
        if (siteData.membership && siteData.membership.length > 0) {
            // check if the business of the member has the appropriate membership to access the site
            if ("member" in req.session && res.locals.member.business.membership_uuid !== null && siteData.membership.some(function (item) {
                return item.uuid == res.locals.member.business.membership_uuid
            }) == false) {
                // if the member is not eligible, throw an error
                throw new Status(403)
            }
        }
        // check if the member is already signed in by checking the session store
        if (req.session.signin?.frontend) {
            return true
        }
        // check if a signin page is registered in the database
        if (!siteMap.has("signin")) {
            throw new Status(404)
        }
        // redirecting to dedicated signin page
        if (req.originalUrl !== `/${localeAssigned}/signin`) {
            let redirectString = `/${localeAssigned}/signin`;
            if (req.originalUrl !== `/${localeAssigned}`) {
                redirectString += `?redirect=${req.originalUrl}`
            }
            return res.redirect(redirectString);
        }
    }

    /**
     * shared function for redirecting to the appropriate collection, if applicable
     * @param { object } siteData 
     * @returns a redirect, if applicable
     */
    function processCollection(siteData) {
        // evaluate wether there are any collections to process
        // to prevent infinite loops, make sure that a collection redirect is only done 
        if (routeItem && routeItem.length <= 1) {
            // resolve the actual apge url including possible collections
            let url = route.site.getUrl(siteData, localeAssigned);
            // check if the final url contains a collection (2 or more "/")
            if (/\/.*\/.*\//g.test(url)) {
                if (req.query) {
                    url += "?";
                    for (const key in req.query) {
                        url += `${key}=${req.query[key]}&`
                    }
                    url = url.replace(/(\&|\?)$/gm, "")
                }
                // if a collection was detected, redirect to the proper url
                return res.redirect(url)
            }
        }
    }

    /**
     * shared function for rendering a page using the data from the database
     * @param { object } siteData 
     * @returns the rendered html to the client via the view engine
     */
    async function renderSite(siteData, context) {
        const t0 = performance.now();
        let siteDataLocalized = siteData;
        res.locals.site.current = { ...{ resource: "page" }, ...siteDataLocalized };
        res.locals.site.request = siteDataLocalized;
        res.locals.inject.header = route.inject.getSiteHeader(siteDataLocalized);
        res.locals.inject.footer = route.inject.getSiteFooter(siteDataLocalized, req.sessionID);
        core.cache.session.set(req.sessionID, res.locals, "frontend");
        // --------------------
        // regular route
        // --------------------
        // database.event.data.create("page", siteDataLocalized.uuid, "view");
        console.log(`it took ${performance.now() - t0} ms from start to before render`)
        return res.render(theme.active.getRenderingSiteView(siteDataLocalized), {
            layout: getRenderingSiteLayout(siteDataLocalized),
            slug,
            compile: {
                content: siteDataLocalized.html ?? ""
            },
            data: {
                context: siteDataLocalized
            },
            ...context
        }, async function(error, html) {
            if (error) {
                const statusSiteData = core.cache.core.getResourceByKey("page", "slug", "status");
                return await renderSite(statusSiteData, {
                    status: error
                })
            }
            return res.send(html)
        });
    }
});

export default router;
