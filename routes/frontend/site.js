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
import * as database from "../../scripts/database/index.js";
import * as theme from "../../scripts/theme/index.js";

router.get("/*", async function (req, res) {
    const themeActive = core.cache.theme.get("data");
    const localeAssigned = res.locals.connection.request.locale;
    const routeItem = route.slug.getRouteItem(req.params["0"], localeAssigned);
    const siteMap = new Map();
    for (const page of core.cache.core.get("page")) {
        page._resource = "page";
        siteMap.set(page.slug, page);
    }
    for (const post of core.cache.core.get("post")) {
        post._resource = "post";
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
        await processCollection(siteData);
        // render the page to the client
        return renderSite(siteData);
    } catch (error) {
        return res.render(theme.active.getStatusRenderingView(error.code), {
            slug: slug,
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
        if (req.path !== `/${localeAssigned}/signin`) {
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
    async function processCollection(siteData) {
        // evaluate wether there are any collections to process
        // to prevent infinite loops, make sure that a collection redirect is only done 
        if (routeItem && routeItem.length <= 1) {
            // resolve the actual apge url including possible collections
            const pageURL = await route.site.getUrl(siteData, localeAssigned);
            // check if the final url contains a collection (2 or more "/")
            if (/\/.*\/.*\//g.test(pageURL)) {
                // if a collection was detected, redirect to the proper url
                return res.redirect(pageURL)
            }
        }
    }

    /**
     * shared function for rendering a page using the data from the database
     * @param { object } siteData 
     * @returns the rendered html to the client via the view engine
     */
    async function renderSite(siteData) {
        const t0 = performance.now();
        res.locals.connection.request.resource = siteData._resource;
        res.locals.connection.request.resource_uuid = siteData.uuid;
        res.locals.connection.request.resource_slug = siteData.slug;
        try {
            await locale.localize.resource(siteData, siteData._resource, localeAssigned);
        } catch (error) {};
        res.locals.site.current = { ...{ resource: "page" }, ...siteData };
        // if siteData is valid, overwrite the content variable
        const content = await core.engine.frontend.renderString(siteData.html ? siteData.html : "", {
            ...res.locals,
            ...{
                themePath: themeActive.file.path_absolute,
                context: "page"
            }
        })
        res.locals.site.request = siteData;
        res.locals.inject.header = route.inject.getSiteHeader(siteData);
        res.locals.inject.footer = route.inject.getSiteFooter(siteData);
        core.cache.session.set(req.sessionID, res.locals);
        // --------------------
        // regular route
        // --------------------
        // database.event.data.create("page", siteData.uuid, "view");
        console.log(`it took ${performance.now() - t0} ms from start to before render`)
        return res.render(theme.active.getRenderingSiteView(siteData), {
            slug: slug,
            content: content,
            data: {
                context: siteData._resource
            }
        });
    }
});

export default router;
