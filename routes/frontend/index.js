// --------------------------------------------------
// node modules
// --------------------------------------------------
const express = require("express");
var app = express.Router();
const path = require("path");
// --------------------------------------------------
// custom modules
// --------------------------------------------------
const database = require("../../scripts/database");
const shared = require("../../scripts/shared");
const config = require("../../config.js");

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
  res.locals.site.url = {};
  res.locals.site.url.root = await database.setting.core.link.getRoot();
  res.locals.site.url.path = req.path;
  res.locals.site.url.base = req.baseUrl;
  res.locals.theme = {};
  res.locals.theme.setting = {};
  res.locals.theme.setting.custom = await database.setting.theme.config.compileSettingCustom();
  next();
})
// --------------------------------------------------
// check if the member has an active and signed in session
// executes on every call of https://partner.elaskon.de/[...] which is not https://partner.elaskon.de/backend
// --------------------------------------------------
app.use(function(req, res, next) {
  // if the member is already signed
  if (req.session.member) {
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

/*
handling of requests via https://partner.elaskon.de/
*/
app.get("/:identifier?", async function(req, res) {
  // check if the member is already signed in by searching for the member object in the session
  if (req.session.member) {
    // if the member is signed in already the landingpage is skipped and the dashboard is rendered
    let slug = req.params.identifier;
    if (slug) {
      let collectionData = await database.setting.core.link.getCollectionBySlug(slug);
      let pageData = await database.page.data.getBySlug(slug);
      res.render("index", {
        content: pageData.html,
        slug: slug
      })
    } else {
      let indexData = await database.page.data.getBySlug("index");
      if ("html" in indexData) {
        res.render("default", {
          slug: slug,
          content: indexData.html
        })
      }
      res.render("index", {
        slug: slug
      });
    }
  } else {
    // render the landingpage with the sign in form
    res.render("signin");
  }
});

/*
handling of requests via https://partner.elaskon.de/dashboard
*/
app.use("/dashboard", require("./dashboard.js"));

module.exports = app;
