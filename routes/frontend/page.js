// --------------------------------------------------
// node modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
import path, { resolve } from "path";
import fs from "fs";
import url from "url";
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";
import * as shared from "../../scripts/shared/index.js";
import * as config from "../../config.js";
import * as file from "../../scripts/file/index.js";
import * as engine from "../../scripts/engine/index.js";
import * as helper from "../../scripts/helper/index.js";
import * as route from "../../scripts/route/index.js";
import * as locale from "../../scripts/locale/index.js";

let themeDirectory = path.join(config.app.root, config.app.theme.path, config.app.theme.directory, "partner.elaskon.de-theme");
let themeViewsDirectory = path.join(themeDirectory, "views");
let themeLayoutsDirectory = path.join(themeViewsDirectory, "layouts");
// --------------------------------------------------
// handling of requests via https://partner.elaskon.de/
// --------------------------------------------------
router.get("/*", async function(req, res, next) {
  // ----------
  // localization
  // ----------
  // get the requested path with possibly containg locale, collection and slug
  const params = req.params["0"];
  const localeAssigned = await locale.request.getCurrent(req, res);
  const regex = new RegExp(`^${localeAssigned}${/\//g.test(params) ? "\/" : ""}`, "g");
  // ----------
  // site content
  // ----------
  // get all others items of the url and cut off the locale string
  const routeItem = params.replace(regex, "").split("/");
  // get the requested route/slug
  let slug = routeItem.pop();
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
          if (fs.existsSync(path.join(themeViewsDirectory, "signin.hbs"))) {
            res.locals.site.current = {...{resource: "page"}, ...{
              slug: "signin"
            }};
            return res.render("signin", res.locals)
          } else {
            return res.render("default", res.locals)
          }
      }
      pageData = await database.page.data.getBySlug(slug);
      if (typeof pageData == "object") {
        if (pageData.published == true) {
          if (pageData.restricted == false) {
            // page is marked as publically available
            // check if the page belongs to a collection and re-route if necessary
            await processCollection(pageData);
            // render the page to the client
            renderPage(pageData)
          } else {
            // check if there is a dedicated signin route and if the member is signed in
            processSignin();
            // ----------
            // access validation
            // ----------
            // get all memberships that are linked to the page (access is only restricted to certain memberships if any membership was linked)
            let pageMembership = await database.pageHasResource.membership.getMembership(pageData.uuid);
            if (pageMembership !== null && pageMembership.length > 0) {
              // check if the business of the member has the appropriate membership to access the site
              if ("member" in req.session && res.locals.member.business.membership_uuid !== null && pageMembership.some(function(item) {
                return item.uuid == res.locals.member.business.membership_uuid
              }) == false) {
                // if the member is not eligible, throw an error
                throw new shared.error.Create(403)
              }
            }
            // check if the page belongs to a collection and re-route if necessary
            await processCollection(pageData)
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
      pageData = await database.page.data.getBySlug("index");
      // make sure that a page with the slug "index" was defined in the backend
      if (typeof pageData == "object" && "html" in pageData) {
        slug = "index";
        renderPage(pageData);
      } else {
        // check if the theme contains a dedicated index.hbs view
        if (fs.existsSync(path.join(themeViewsDirectory, "index.hbs"))) {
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
    if (fs.existsSync(path.join(themeViewsDirectory, "error.hbs"))) {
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
    if (("signin" in req.session == false || "frontend" in req.session.signin == false) && fs.existsSync(path.join(themeViewsDirectory, "signin.hbs"))) {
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
    return new Promise(async function(resolve, reject) {
        // evaluate wether there are any collections to process
        // to prevent infinite loops, make sure that a collection redirect is only done 
        if (routeItem.length == 0) {
          // only fetch the collection data when its really necessary
          const collectionAll = await database.setting.core.link.getCollectionAll();
          // make sure there is at least one collection defined
          if (collectionAll.length > 0) {
            // get all tags linked to the page
            const pageTagAll = await database.pageHasResource.tag.getTag(pageData.uuid);
            // resolve the actual apge url including possible collections
            let pageURL = await route.site.getUrl(pageData, pageTagAll, collectionAll, localeAssigned);
            // check if the final url contains a collection (2 or more "/")
            if (/\/.*\/.*\//g.test(pageURL)) {
              // if a collection was detected, redirect to the proper url
              return res.redirect(pageURL)
            }
          }
        }
        resolve()
    })
  }
  // ----------
  // shared function for rendering a regular page
  // ----------
  async function renderPage(pageData) {
    res.locals.site.current = {...{resource: "page"}, ...pageData};
    // if pageData is valid, overwrite the content variable
    // compile the html string stored in the database to allow working with handlebars variables
    // the context deferrs from the context in the themes and is defined in the global routing index.js
    // compile the template string
    let template = engine.frontend()._compileTemplate(pageData.html);
    // --------------------
    // parameters for compiling
    // --------------------
    // the options object for the handlebars compiling
    templateOptions = {
      // combine the custom helpers and the page specific ones
      helpers: Object.assign({...helper}, {
        page: function(options) {
          return options.fn(pageData)
        }
      })
    }
    // compile the context for the template rendering
    // a themePath should be provided in order to ensure the helpers working
    let context = Object.assign({...res.locals}, {
      themePath: themeDirectory
    })
    // render the template and pass in the custom helpers
    content = engine.frontend()._renderTemplate(template, context, templateOptions);
    res.locals.site.request = pageData;
    res.locals.connection.request.locale = localeAssigned;
    res.locals.inject.header += route.inject.getSiteHeader(pageData);
    res.locals.inject.footer += route.inject.getSiteFooter(pageData);
    // --------------------
    // regular route
    // --------------------
    if (fs.existsSync(path.join(themeViewsDirectory, slug + ".hbs"))) {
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
