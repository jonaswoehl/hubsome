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

let themeDirectory = path.join(config.app.root, config.app.theme.path, config.app.theme.directory, "partner.elaskon.de-theme");
let themeViewsDirectory = path.join(themeDirectory, "views");
let themeLayoutsDirectory = path.join(themeViewsDirectory, "layouts");

// --------------------------------------------------
// handling of requests via https://partner.elaskon.de/
// --------------------------------------------------
app.get("/:identifier?/:nested_slug?", async function(req, res) {
  // get the requested route/slug
  let slug = req.params.identifier;
  try {
    // check if the member is already signed in by searching for the member object in the session
    if (req.session.member) {
      // initialize the variable that will hold the compiled html to be insertend in the {{{content}}} block in the view
      let title;
      let context = {
        slug: slug,
        helpers: {
          page: function(options) {
            return options.fn(pageData)
          }
        }
      }
      // if the member is signed in already the landingpage is skipped and the dashboard is rendered
      // check if the url was called with a slug
      if (slug) {
        if (slug == "index") {
          res.redirect("/")
        }
        // let collectionData = await database.setting.core.link.getCollectionBySlug(slug);
        let pageData = await database.page.data.getBySlug(slug);
        if (pageData) {
          res.locals.site.title = pageData.title;
        }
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
          // if pageData is valid, overwrite the content variable
          // compile the html string stored in the database to allow working with handlebars variables
          // the context deferrs from the context in the themes and is defined in the global routing index.js
          content = engine.frontend.handlebars.compile(pageData.html)(req.app.locals.context)
        } else {
          throw new shared.error.Create(404)
        }
        // --------------------
        // regular route
        // --------------------
        if (fs.existsSync(path.join(themeViewsDirectory, slug + ".hbs")) == true) {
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
          res.locals.site.title = pageData.title;
          // compile the html string stored in the database to allow working with handlebars variables
          content = engine.frontend.handlebars.compile(pageData.html)(req.app.locals.context)
        }
        // check if the theme contains a dedicated index.hbs view
        if (fs.existsSync(path.join(themeViewsDirectory, "index.hbs")) == true) {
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
    } else {
      // render the landingpage with the sign in form
      res.render("signin");
    }
  } catch(error) {
    if (fs.existsSync(path.join(themeViewsDirectory, "error.hbs")) == true) {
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
