// --------------------------------------------------
// node modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as shared from "../../scripts/shared/index.js";
import * as core from "../../scripts/core/index.js";
import * as route from "../../scripts/route/index.js";
import * as locale from "../../scripts/locale/index.js";
import * as database from "../../scripts/database/index.js";

router.get("/*", async function (req, res, next) {
    const t0 = performance.now()
    const themeActive = core.cache.theme.get("data");
    const localeAssigned = res.locals.connection.request.locale;
    console.log("locale assigned in page route", localeAssigned)
    const routeItem = route.slug.getRouteItem(req.params["0"], localeAssigned);
    const cacheCorePage = core.cache.core.get("page");
    const cacheThemeView = core.cache.theme.get("view");
    let slug = route.slug.extractFromRouteItem(routeItem);
    // initialize the variable that will hold the compiled html to be insertend in the {{{content}}} block in the view
    let content;
    let templateOptions;
    let pageData;
    try {
        // --------------------
        // publically available pages
        // when public == true and published == true and pageHasMembership == null
        // --------------------
        if (slug !== "") {
            const t1 = performance.now();
            const pageIndex = cacheCorePage.findIndex(function (pageItem) {
                return pageItem.slug === slug
            })
            console.log(`it took ${performance.now() - t1} ms to find the page`)
            pageData = pageIndex !== -1 ? cacheCorePage[pageIndex] : null;
            switch (slug) {
                case "index":
                    return res.redirect(`/${localeAssigned}`);
                case "signin":
                    if (pageData !== null) {
                        return renderPage(pageData)
                    }
                    if (cacheThemeView.includes("signin")) {
                        res.locals.site.current = {
                            resource: "page",
                            slug: "signin"
                        };
                        return res.render("signin", res.locals)
                    } else {
                        return res.render("default", res.locals)
                    }
            }
            if (pageData !== null) {
                if (pageData.published == true) {
                    if (pageData.restricted == false) {
                        // page is marked as publically available
                        // check if the page belongs to a collection and re-route if necessary
                        processCollection(pageData);
                        // render the page to the client
                        return renderPage(pageData)
                    } else {
                        // check if there is a dedicated signin route and if the member is signed in
                        processSignin();
                        // ----------
                        // access validation
                        // ----------
                        if (pageData.membership !== null && pageData.membership.length > 0) {
                            // check if the business of the member has the appropriate membership to access the site
                            if ("member" in req.session && res.locals.member.business.membership_uuid !== null && pageData.membership.some(function (item) {
                                return item.uuid == res.locals.member.business.membership_uuid
                            }) == false) {
                                // if the member is not eligible, throw an error
                                throw new shared.status.Status(403)
                            }
                        }
                        // check if the page belongs to a collection and re-route if necessary
                        processCollection(pageData)
                        // render the page to the client
                        return renderPage(pageData)
                    }
                } else {
                    throw new shared.status.Status(404)
                }
            } else {
                throw new shared.status.Status(404)
            }
        } else {
            // --------------------
            // routes without a slug
            // --------------------
            processSignin();
            // check if a page with the slug "index" was created
            const pageIndex = cacheCorePage.findIndex(function (pageItem) {
                return pageItem.slug === "index"
            })
            pageData = pageIndex !== -1 ? cacheCorePage[pageIndex] : null;
            // make sure that a page with the slug "index" was defined in the backend
            if (typeof pageData == "object" && "html" in pageData) {
                slug = "index";
                return renderPage(pageData);
            } else {
                // check if the theme contains a "index.hbs" file
                return res.render(cacheThemeView.includes("index") ? "index" : "default", {
                    slug: slug,
                    content: content
                })
            }
        }
    } catch (error) {
        return res.render(cacheThemeView.includes("status") ? "status" : "default", {
            slug: slug,
            status: error
        })
    }
    function processSignin() {
        // check if a signin page is registered in the database
        const pageSigninIndex = cacheCorePage.findIndex(function (pageItem) {
            return pageItem.slug === "signin"
        })
        // --------------------
        // redirecting to dedicated signin page
        // --------------------
        // check if the member is already signed in by searching for the member object in the session
        // check if a view called "signin.hbs" exists; if so a redirect to /signin will be done
        // if no dedicated signin.hbs view is existent, the default view will be rendered
        if (("signin" in req.session == false || "frontend" in req.session.signin == false) && (pageSigninIndex !== -1 || cacheThemeView.includes("signin"))) {
            if (req.path !== `/${localeAssigned}/signin`) {
                let redirectString = `/${localeAssigned}/signin`;
                if (req.originalUrl !== `/${localeAssigned}`) {
                    redirectString += `?redirect=${req.originalUrl}`
                }
                return res.redirect(redirectString);
            }
        }
    }
    // ----------
    // shared function for checking if a page is part of a collection and needs to be redirected
    // ----------
    function processCollection(pageData) {
        // evaluate wether there are any collections to process
        // to prevent infinite loops, make sure that a collection redirect is only done 
        if (routeItem.length == 0) {
            // resolve the actual apge url including possible collections
            const pageURL = route.site.getUrl(pageData, localeAssigned);
            // check if the final url contains a collection (2 or more "/")
            if (/\/.*\/.*\//g.test(pageURL)) {
                // if a collection was detected, redirect to the proper url
                return res.redirect(pageURL)
            }
        }
        return true
    }
    // ----------
    // shared function for rendering a regular page
    // ----------
    async function renderPage(pageData) {
        const t0 = performance.now();
        res.locals.connection.request.resource = "page";
        res.locals.connection.request.resource_uuid = pageData.uuid;
        res.locals.connection.request.resource_slug = pageData.slug;
        console.log(`written sessionData within ${performance.now() - t0} ms`)
        try {
            await locale.localize.resource(pageData, "page", localeAssigned);
        } catch (error) { };
        res.locals.site.current = { ...{ resource: "page" }, ...pageData };
        // if pageData is valid, overwrite the content variable
        content = await core.engine.frontend.renderString(pageData.html !== null ? pageData.html : "", {
            ...res.locals,
            ...{
                themePath: themeActive.file.path_absolute,
                context: "page"
            }
        })
        res.locals.site.request = pageData;
        res.locals.inject.header = route.inject.getSiteHeader(pageData);
        res.locals.inject.footer = route.inject.getSiteFooter(pageData);
        // --------------------
        // regular route
        // --------------------
        database.event.data.create("page", pageData.uuid, "view");
        console.log(`it took ${performance.now() - t0} ms from start to before render`)
        return res.render(cacheThemeView.includes(slug) ? slug : "default", {
            slug: slug,
            content: content,
            data: {
                context: "page"
            }
        });
    }
});

export default router;
