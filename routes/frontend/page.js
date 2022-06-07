// --------------------------------------------------
// node modules
// --------------------------------------------------
const express = require("express");
var app = express.Router();
const path = require("path");
const fs = require("fs");
const expressHandlebars = require("express-handlebars");
// --------------------------------------------------
// custom modules
// --------------------------------------------------
const database = require("../../scripts/database");
const shared = require("../../scripts/shared");
const config = require("../../config.js");
const file = require("../../scripts/file");
const engine = require("../../scripts/engine");
const helper = require("../../scripts/helper");

let themeDirectory = path.join(config.app.root, config.app.theme.path, config.app.theme.directory, "partner.elaskon.de-theme");
let themeViewsDirectory = path.join(themeDirectory, "views");
let themeLayoutsDirectory = path.join(themeViewsDirectory, "layouts");

// --------------------------------------------------
// handling of requests via https://partner.elaskon.de/
// --------------------------------------------------
app.get("/:identifier?/:nested_slug?", async function(req, res, next) {
  // get the requested route/slug
  let slug = req.params.identifier;
  // initialize the variable that will hold the compiled html to be insertend in the {{{content}}} block in the view
  let content;
  let title;
  let templateOptions;
  let pageData;
  try {
    // --------------------
    // publically available pages
    // when public == true and published = true and pageHasMembership == null
    // --------------------
    if (req.params.identifier && req.params.nested_slug) {
      pageData = await database.page.data.getBySlug(req.params.nested_slug);
    } else {
      pageData = await database.page.data.getBySlug(req.params.identifier);
    }
    if (req.params.identifier) {
      if (typeof pageData == "object" && pageData.restricted == false && pageData.published == true) {
        res.locals.site_current = {
          resource: "page",
          uuid: pageData.uuid
        }
        // if pageData is valid, overwrite the content variable
        // compile the html string stored in the database to allow working with handlebars variables
        // the context deferrs from the context in the themes and is defined in the global routing index.js
        // compile the template string
        let template = engine.frontend._compileTemplate(pageData.html);
        // --------------------
        // parameters for compiling
        // --------------------
        // the options object for the handlebars compiling
        templateOptions = {
          // combine the custom helpers and the page specific ones
          helpers: Object.assign(helper, {
            page: function(options) {
              return options.fn(pageData)
            }
          })
        }
        // render the template and pass in the custom helpers
        content = engine.frontend._renderTemplate(template, req.app.locals.context, templateOptions);
        res.locals.site.title = pageData.title;
        // --------------------
        // regular route
        // --------------------
        if (fs.existsSync(path.join(themeViewsDirectory, slug + ".hbs"))) {
          res.render(slug, {
            slug: slug,
            content: content
          });
        } else {
          res.render("default", {
            slug: slug,
            content: content
          })
        }
        // to do
        // routing needs to be ended here, otherwise the redirect to signin will be done
        throw true;
      }
    }
    // --------------------
    // redirecting to dedicated signin page
    // --------------------
    // check if the member is already signed in by searching for the member object in the session
    // check if a view called "signin.hbs" exists; if so a redirect to /signin will be done
    // if no dedicated signin.hbs view is existent, the default view will be rendered
    if ("member" in req.session == false && fs.existsSync(path.join(themeViewsDirectory, "signin.hbs"))) {
      if (req.path !== "/signin") {
        res.redirect("/signin");
      }
    }
    // --------------------
    // regular routing
    // --------------------
    // if the member is signed in already the landingpage is skipped and the dashboard is rendered
    // check if the url was called with a slug
    if (slug) {
      switch (slug) {
        case "index":
          res.redirect("/");
          break;
        case "signin":
          if (fs.existsSync(path.join(themeViewsDirectory, "signin.hbs"))) {
            res.render("signin", {})
          } else {
            res.render("default", {})
          }
          break;
      }
      pageData = await database.page.data.getBySlug(slug);
      // --------------------
      // parameters for compiling
      // --------------------
      // the options object for the handlebars compiling
      templateOptions = {
        // combine the custom helpers and the page specific ones
        helpers: Object.assign(helper, {
          page: function(options) {
            return options.fn(pageData)
          }
        })
      }
      // set the context that has the same structure for all page routes
      // --------------------
      // collection route
      // --------------------
      let collectionAll = await database.setting.core.link.getCollectionAll();
      // evaluate wether there are any collections to process
      if (collectionAll.length > 0) {
        // ----------
        // redirect a site called by its original slug to the site with the collection slug
        // ----------
        if (pageData) {
          let pageTagAll = await database.pageHasResource.tag.getTag(pageData.uuid);
          if (pageTagAll && pageTagAll.length > 0) {
            let collectionSlug;
            if (collectionAll.length > 0) {
              collectionAll.forEach(function(collectionItem) {
                if (pageTagAll.some(function(item) {
                  return item.uuid == collectionItem.tag_uuid
                })) {
                  collectionSlug = collectionItem.slug
                }
              })
              if (typeof collectionSlug == "string" && collectionSlug !== "") {
                res.redirect("/" + collectionSlug + "/" + slug)
              }
            }
          }
        }
        // ----------
        // process routes pointing to a collection
        // ----------
        if (collectionAll.some(function(item) {
          return item.slug == slug
        })) {
          pageData = await database.page.data.getBySlug(req.params.nested_slug);
        }
      }
      // check if pageData was returned
      if (typeof pageData == "object" && "html" in pageData) {
        res.locals.site_current = {
          resource: "page",
          uuid: pageData.uuid
        }
        // if pageData is valid, overwrite the content variable
        // compile the html string stored in the database to allow working with handlebars variables
        // the context deferrs from the context in the themes and is defined in the global routing index.js
        // compile the template string
        let template = engine.frontend._compileTemplate(pageData.html);
        // --------------------
        // parameters for compiling
        // --------------------
        // the options object for the handlebars compiling
        templateOptions = {
          // combine the custom helpers and the page specific ones
          helpers: Object.assign(helper, {
            page: function(options) {
              return options.fn(pageData)
            }
          })
        }
        // render the template and pass in the custom helpers
        content = engine.frontend._renderTemplate(template, req.app.locals.context, templateOptions);
        res.locals.site.title = pageData.title;
      } else {
        throw new shared.error.Create(404)
      }
      // --------------------
      // regular route
      // --------------------
      if (fs.existsSync(path.join(themeViewsDirectory, slug + ".hbs"))) {
        res.render(slug, {
          slug: slug,
          content: content
        })
      } else {
        res.render("default", {
          slug: slug,
          content: content
        })
      }
    } else {
      // --------------------
      // routes without a slug
      // --------------------
      // check if a page with the slug "index" was created
      pageData = await database.page.data.getBySlug("index");
      // make sure that a page with the slug "index" was defined in the backend
      if (typeof pageData == "object" && "html" in pageData) {
        // compile the html string stored in the database to allow working with handlebars variables
        // compile the template string
        let template = engine.frontend._compileTemplate(pageData.html);
        // render the template and pass in the custom helpers
        content = engine.frontend._renderTemplate(template, req.app.locals.context, templateOptions);
        res.locals.site.title = pageData.title;
      }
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
});

module.exports = app;
