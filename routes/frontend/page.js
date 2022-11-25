// --------------------------------------------------
// node modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
import path, { resolve } from "path";
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as shared from "../../scripts/shared/index.js";
import * as config from "../../config.js";
import * as core from "../../scripts/core/index.js";
import * as route from "../../scripts/route/index.js";
import * as locale from "../../scripts/locale/index.js";
import { cache as cacheCore } from "../../scripts/core/cache/core.js";
import { cache as cacheTheme } from "../../scripts/core/cache/theme.js";

const themeDirectory = path.join(config.app.root, config.app.theme.path, config.app.theme.directory, "partner.elaskon.de-theme");
const themeViewsDirectory = path.join(themeDirectory, "views");
// --------------------------------------------------
// handling of requests via https://partner.elaskon.de/
// --------------------------------------------------
router.get("/*", async function(req, res, next) {
  const localeAssigned = res.locals.connection.request.locale;
  const routeItem = route.slug.getRouteItem(req.params["0"], localeAssigned);
  const cacheCorePage = cacheCore.get("page");
  const cacheThemeView = cacheTheme.get("view");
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
      switch (slug) {
        case "index":
          return res.redirect(`/${localeAssigned}`);
        case "signin":
          if (cacheThemeView.includes("signin")) {
            res.locals.site.current = {...{resource: "page"}, ...{
              slug: "signin"
            }};
            return res.render("signin", res.locals)
          } else {
            return res.render("default", res.locals)
          }
      }
      const pageIndex = cacheCorePage.findIndex(function(pageItem) {
        return pageItem.slug === slug
      })
      pageData = pageIndex !== -1 ? cacheCorePage[pageIndex] : null;
      if (pageData !== null) {
        if (pageData.published == true) {
          if (pageData.restricted == false) {
            // page is marked as publically available
            // check if the page belongs to a collection and re-route if necessary
            processCollection(pageData);
            // render the page to the client
            renderPage(pageData)
          } else {
            // check if there is a dedicated signin route and if the member is signed in
            processSignin();
            // ----------
            // access validation
            // ----------
            if (pageData.membership !== null && pageData.membership.length > 0) {
              // check if the business of the member has the appropriate membership to access the site
              if ("member" in req.session && res.locals.member.business.membership_uuid !== null && pageData.membership.some(function(item) {
                return item.uuid == res.locals.member.business.membership_uuid
              }) == false) {
                // if the member is not eligible, throw an error
                throw new shared.error.Create(403)
              }
            }
            // check if the page belongs to a collection and re-route if necessary
            processCollection(pageData)
            // render the page to the client
            renderPage(pageData)
          }
        } else {
          throw new shared.error.Create(404)
        }
      } else {
        throw new shared.error.Create(404)
      }
    } else {
      // --------------------
      // routes without a slug
      // --------------------
      processSignin();
      // check if a page with the slug "index" was created
      const pageIndex = cacheCorePage.findIndex(function(pageItem) {
        return pageItem.slug === "index"
      })
      pageData = pageIndex !== -1 ? cacheCorePage[pageIndex] : null;
      // make sure that a page with the slug "index" was defined in the backend
      if (typeof pageData == "object" && "html" in pageData) {
        slug = "index";
        renderPage(pageData);
      } else {
        // check if the theme contains a dedicated index.hbs view
        if (cacheThemeView.includes("index")) {
          // index.hbs exists
          res.render("index", {
            slug: slug,
            content: content
          });
        } else {
          // index.hbs does not exist
          res.render("default", {
            slug: slug,
            content: content
          })
        }
      }
    }
  } catch(error) {
    if (cacheThemeView.includes("error")) {
      res.render("error", {
        slug: slug,
        error: error
      })
    } else {
      res.render("default", {
        slug: slug,
        content: error
      })
    }
  }
  function processSignin() {
    // --------------------
    // redirecting to dedicated signin page
    // --------------------
    // check if the member is already signed in by searching for the member object in the session
    // check if a view called "signin.hbs" exists; if so a redirect to /signin will be done
    // if no dedicated signin.hbs view is existent, the default view will be rendered
    if (("signin" in req.session == false || "frontend" in req.session.signin == false) && cacheThemeView.includes("signin")) {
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
    try {
      await locale.localize.resource(pageData, "page", localeAssigned);
    } catch(error) {};
    res.locals.site.current = {...{resource: "page"}, ...pageData};
    // if pageData is valid, overwrite the content variable
    // compile the html string stored in the database to allow working with handlebars variables
    // the context deferrs from the context in the themes and is defined in the global routing index.js
    // compile the template string
    const template = core.engine.frontend._compileTemplate(pageData.html);
    // --------------------
    // parameters for compiling
    // --------------------
    // the options object for the handlebars compiling
    templateOptions = {
      // combine the custom helpers and the page specific ones
      helpers: {...core.engine.helperBackend, ...core.engine.helperFrontend, ...{
        page: function(options) {
          return options.fn(pageData)
        }
      }},
      partials: await core.engine.frontend.getPartials()
    };
    const t1 = performance.now();
    // compile the context for the template rendering
    // a themePath should be provided in order to ensure the helpers working
    const context = {...res.locals, ...{
      themePath: themeDirectory,
      context: "page"
    }}
    // console.log(`PERFORMANCE USING SPREAD: ${performance.now() - t1} ms`)
    // render the template and pass in the custom helpers
    content = core.engine.frontend._renderTemplate(template, context, templateOptions);
    res.locals.site.request = pageData;
    res.locals.inject.header += route.inject.getSiteHeader(pageData);
    res.locals.inject.footer += route.inject.getSiteFooter(pageData);
    // --------------------
    // regular route
    // --------------------
    if (cacheThemeView.includes(slug)) {
      res.render(slug, {
        slug: slug,
        content: content,
        data: {
          context: "page"
        }
      });
    } else {
      res.render("default", {
        slug: slug,
        content: content,
        data: {
          context: "page"
        }
      })
    }
    resolve();
  }
});

export default router;
