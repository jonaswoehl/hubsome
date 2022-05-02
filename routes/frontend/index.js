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
    res.locals.advisor = await database.businessHasResource.advisor.getAdvisor(req.session.member.business_uuid);
    res.locals.member = req.session.member;
    res.locals.membership = await database.membership.data.get(req.session.member.membership_uuid);
    res.locals.page = await database.page.all.get();
    res.locals.post = await database.postHasResource.membership.getPost(req.session.member.membership_uuid);
  }
  next();
})
// --------------------------------------------------
// context for use inside the frontend editor
// --------------------------------------------------
app.use(function(req, res, next) {
  // construct the data that will be available
  let context = {
    advisor: res.locals.advisor,
    member: res.locals.member,
    membership: res.locals.membership
  };
  // make the data available for all routes from here
  req.app.locals.context = context;
  next();
})
// --------------------------------------------------
// handling of functional routes
// --------------------------------------------------
app.use("/share", require("./share"));
app.use("/post", require("./post"));
app.use("/", require("./page"));

module.exports = app;
