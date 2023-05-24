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
    const cacheCorePage = core.cache.core.get("page");
    const cacheThemeView = core.cache.theme.get("view");
    let slug = route.slug.extractFromRouteItem(routeItem);
    // initialize the variable that will hold the compiled html to be insertend in the {{{content}}} block in the view
    try {
        // --------------------
        // publically available pages
        // when public == true and published == true and pageHasMembership == null
        // --------------------
        switch (slug) {
            case "index":
                return res.redirect(`/${localeAssigned}`);
            case null:
                slug = "index";
                break;
        };
        const pageIndex = cacheCorePage.findIndex(function (pageItem) {
            return pageItem.slug === slug
        });
        if (pageIndex === -1) {
            throw new Status(404)
        };
        const pageData = cacheCorePage[pageIndex];
        // check the necessary permissions and re-route if necessary
        processPermission(pageData);
        // check if the page belongs to a collection and re-route if necessary
        processCollection(pageData);
        // render the page to the client
        return renderPage(pageData);
    } catch (error) {
        return res.render(cacheThemeView.includes("status") ? "status" : "default", {
            slug: slug,
            status: error
        })
    }

    /**
     * 
     * @param { object } pageData 
     * @returns 
     */
    function processPermission(pageData) {
        if (pageData.published == false) {
            throw new Status(404)
        }
        if (pageData.restricted == false) {
            return true
        }
        if (pageData.membership && pageData.membership.length > 0) {
            // check if the business of the member has the appropriate membership to access the site
            if ("member" in req.session && res.locals.member.business.membership_uuid !== null && pageData.membership.some(function (item) {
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
        const pageSigninIndex = cacheCorePage.findIndex(function (pageItem) {
            return pageItem.slug === "signin"
        });
        if (pageSigninIndex === -1) {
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
     * @param { object } pageData 
     * @returns a redirect, if applicable
     */
    function processCollection(pageData) {
        // evaluate wether there are any collections to process
        // to prevent infinite loops, make sure that a collection redirect is only done 
        if (routeItem && routeItem.length <= 1) {
            // resolve the actual apge url including possible collections
            const pageURL = route.site.getUrl(pageData, localeAssigned);
            // check if the final url contains a collection (2 or more "/")
            if (/\/.*\/.*\//g.test(pageURL)) {
                // if a collection was detected, redirect to the proper url
                return res.redirect(pageURL)
            }
        }
    }

    /**
     * shared function for rendering a page using the data from the database
     * @param { object } pageData 
     * @returns the rendered html to the client via the view engine
     */
    async function renderPage(pageData) {
        const t0 = performance.now();
        res.locals.connection.request.resource = "page";
        res.locals.connection.request.resource_uuid = pageData.uuid;
        res.locals.connection.request.resource_slug = pageData.slug;
        try {
            await locale.localize.resource(pageData, "page", localeAssigned);
        } catch (error) { };
        res.locals.site.current = { ...{ resource: "page" }, ...pageData };
        // if pageData is valid, overwrite the content variable
        const content = await core.engine.frontend.renderString(pageData.html ? pageData.html : "", {
            ...res.locals,
            ...{
                themePath: themeActive.file.path_absolute,
                context: "page"
            }
        })
        res.locals.site.request = pageData;
        res.locals.inject.header = route.inject.getSiteHeader(pageData);
        res.locals.inject.footer = route.inject.getSiteFooter(pageData);
        core.cache.session.set(req.sessionID, res.locals);
        // --------------------
        // regular route
        // --------------------
        database.event.data.create("page", pageData.uuid, "view");
        console.log(`it took ${performance.now() - t0} ms from start to before render`)
        return res.render(theme.active.getRenderingView(pageData), {
            slug: slug,
            content: content,
            data: {
                context: "page"
            }
        });
    }
});

export default router;
