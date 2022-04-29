// --------------------------------------------------
// node modules
// --------------------------------------------------
const express = require("express");
var app = express.Router();
const path = require("path");
const fs = require("fs");
// --------------------------------------------------
// custom modules
// --------------------------------------------------
const database = require("../../scripts/database");
const shared = require("../../scripts/shared");
const config = require("../../config.js");
const file = require("../../scripts/file");

let themeDirectory = path.join(config.app.root, config.app.theme.path, config.app.theme.directory, "partner.elaskon.de-theme");
let themeViewsDirectory = path.join(themeDirectory, "views");
let themeLayoutsDirectory = path.join(themeViewsDirectory, "layouts");

// --------------------------------------------------
// check if the member has an active and signed in session
// executes on every call of https://partner.elaskon.de/[...] which is not https://partner.elaskon.de/backend
// --------------------------------------------------
app.use(async function(req, res, next) {
  // if the member is already signed
  if (req.session.member) {
    // update the session data to reflect backend changes immediately
    req.session.member = await database.member.data.get(req.session.member.uuid);
    // exit this middleware of app.use() and proceed to the next one
    next();
  } else {
    // ignore special cases to prevent infinite loops
    // case "/" is when the member filled out the sign in form and was redirected to the email confirmation
    // case "/signin/frontend" is when the member comes from the signin email with the signin link
    if (req.path === "/" || req.path === "/signin/frontend") {
      // exit this middleware of app.use() and proceed to the next one
      next();
    } else {
      // redirect to the landing page to enforce the sign in
      res.redirect("/");
    }
  }
})
// --------------------------------------------------
// data defined in res.locals is available in every route from here
// --------------------------------------------------
app.use(async function(req, res, next) {
  // get the business that runs the plattform and write it to the session for displaying purpose
  let coreBusinessUuid = await database.setting.core.brand.getBusiness();
  let settingCoreLink = await database.setting.core.link.get();
  res.locals.brand = {
    business: await database.business.data.get(coreBusinessUuid),
    logo: path.join("/media", file.utility.createMediaPathRelative("business", coreBusinessUuid, "avatar"), "avatar_l.png")
  }
  res.locals.core = {};
  res.locals.navigation = await database.navigation.all.getByResourceGroup("frontend")
  res.locals.theme = {
    setting: {
      custom: await database.setting.theme.config.compileSettingCustom()
    }
  }
  res.locals.site = {
    name: settingCoreLink.root.name,
    url: {
      root: settingCoreLink.root,
      path: req.path,
      base: req.baseUrl
    }
  }
  // only make the following data available when the member is signed in
  if (req.session.member) {
    res.locals.member = req.session.member;
    res.locals.page = await database.page.all.get();
    res.locals.post = await database.postHasResource.membership.getPost(req.session.member.membership_uuid);
  }
  next();
})
// --------------------------------------------------
// handling of functional routes
// --------------------------------------------------
app.use("/share", require("./share"));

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
      let content;
      let title;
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
          content = pageData.html
        } else {
          throw new shared.error.Create(404)
        }
        // --------------------
        // regular route
        // --------------------
        if (fs.existsSync(path.join(themeLayoutsDirectory, slug + ".hbs")) == true) {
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
        let indexData = await database.page.data.getBySlug("index");
        // make sure that a page with the slug "index" was defined in the backend
        if (typeof indexData == "object" && "html" in indexData) {
          res.locals.site.title = indexData.title;
          content = indexData.html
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
