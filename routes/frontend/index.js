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
  res.locals.core = {};
  // get the business that runs the plattform and write it to the session for displaying purpose
  let coreBusinessUuid = await database.setting.core.brand.getBusiness();
  res.locals.site = {};
  res.locals.site.brand = {};
  res.locals.site.brand.business = await database.business.data.get(coreBusinessUuid);
  res.locals.site.brand.business.logo = path.join("media", file.utility.createMediaPathRelative("business", coreBusinessUuid, "avatar"), "avatar_l.png"),
  res.locals.site.url = {};
  res.locals.site.url.root = await database.setting.core.link.getRoot();
  res.locals.site.url.path = req.path;
  res.locals.site.url.base = req.baseUrl;
  res.locals.member = req.session.member;
  res.locals.theme = {};
  res.locals.theme.setting = {};
  res.locals.theme.setting.custom = await database.setting.theme.config.compileSettingCustom();
  res.locals.navigation = await database.navigation.all.getByResourceGroup("frontend");
  res.locals.page = await database.page.all.get();
  shared.debug("session", req.session)
  res.locals.post = await database.postHasResource.membership.getPost(req.session.member.membership_uuid);
  next();
})
// --------------------------------------------------
// handling of functional routes
// --------------------------------------------------
app.use("/share", require("./share"));

// --------------------------------------------------
// handling of requests via https://partner.elaskon.de/
// --------------------------------------------------
app.get("/:identifier?", async function(req, res) {
  // get the requested route/slug
  let slug = req.params.identifier;
  try {
    // check if the member is already signed in by searching for the member object in the session
    if (req.session.member) {
      // initialize the variable that will hold the compiled html to be insertend in the {{{content}}} block in the view
      let content;
      // if the member is signed in already the landingpage is skipped and the dashboard is rendered
      // check if the url was called with a slug
      if (slug) {
        if (slug == "index") {
          res.redirect("/")
        }
        // let collectionData = await database.setting.core.link.getCollectionBySlug(slug);
        let pageData = await database.page.data.getBySlug(slug);
        // check if pageData was returned
        if (typeof pageData == "object" && "html" in pageData) {
          // if pageData is valid, overwrite the content variable
          content = pageData.html
        } else {
          throw new shared.error.Create(404)
        }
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
        let indexData = await database.page.data.getBySlug("index");
        // make sure that a page with the slug "index" was defined in the backend
        if (typeof indexData == "object" && "html" in indexData) {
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
