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
// check for active resources and update their data
// executes on every call of https://partner.elaskon.de/[...]
// --------------------------------------------------
app.use(async function(req, res, next) {
  // global boolean in session indicating that the client is signed in (backend or frontend)
  res.locals.signin = req.session.signin;
  if (req.session.signin) {
    if ("member" in req.session) {
      // update the session data to reflect backend changes immediately
      req.session.member = await database.member.data.get(req.session.member.uuid);
    }
    if ("advisor" in req.session) {
      // update the session data to reflect backend changes immediately
      req.session.advisor = await database.advisor.data.get(req.session.advisor.uuid);
    }
  }
  // exit this middleware of app.use() and proceed to the next one
  next();
})

// --------------------------------------------------
// data defined in res.locals is available in every route from here
// --------------------------------------------------
app.use(async function(req, res, next) {
  res.locals.connection = {
    request: {
      original_url: req.originalUrl,
      base_url: req.baseUrl
    }
  }
  // get the business that runs the plattform and write it to the session for displaying purpose
  let coreBusinessUuid = await database.setting.core.brand.getBusiness();
  let settingCoreLink = await database.setting.core.link.get();
  res.locals.brand = {
    business: await database.business.data.get(coreBusinessUuid),
    logo: path.join("/media", file.utility.createMediaPathRelative("business", coreBusinessUuid, "avatar"), "avatar_l.png"),
    social: await database.setting.core.social.get()
  }
  res.locals.navigation = await database.navigation.all.getByResourceGroup("frontend");
  // get the active theme to retreive its config for the frontend
  let themeActive = await database.theme.data.getActive();
  res.locals.theme = {
    setting: {
      custom: await database.theme.data.getConfigCustom({
        theme_uuid: themeActive.uuid
      })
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
  if (req.session.signin) {
    if (req.session.member) {
      res.locals.member = req.session.member;
      res.locals.member.business = await database.business.data.get(req.session.member.business_uuid);
      res.locals.member.advisor = await database.businessHasResource.advisor.getAdvisor(req.session.member.business_uuid);
      if (res.locals.member.advisor !== null && res.locals.member.advisor.length > 0) {
        await Promise.all(res.locals.member.advisor.map(async function(item) {
          item.business = await database.business.data.get(item.business_uuid)
        }))
      }
      res.locals.member.membership = await database.membership.data.get(req.session.member.business.membership_uuid);
      let filePath = "/";
      if (req.query.path) {
        filePath = req.query.path
      }
      res.locals.member.file = await database.fileHasResource.membership.getFileByPath(req.session.member.business.membership_uuid, filePath);
      if (res.locals.member.file !== null && res.locals.member.file.length > 0) {
        await Promise.all(res.locals.member.file.map(async function(item) {
          item.advisor = await database.fileHasResource.advisor.getAdvisor(item.uuid)
        }))
      }
      // get only the posts available for the membership
      res.locals.member.post = await database.postHasResource.membership.getPost(req.session.member.business.membership_uuid);
      // extend the post data
      if (res.locals.member.post !== null && res.locals.member.post.length > 0) {
        await Promise.all(res.locals.member.post.map(async function(item) {
          item.tag = await database.postHasResource.tag.getTag(item.uuid);
          item.user = await database.postHasResource.user.getUser(item.uuid);
        }));
      }
      res.locals.page = await database.page.all.get();
    }
    if (req.session.advisor) {
      res.locals.advisor = await database.advisor.data.get(req.session.advisor.uuid);
      res.locals.advisor.business = await database.businessHasResource.advisor.getBusiness(req.session.advisor.uuid);
      res.locals.page = await database.page.all.get();
      res.locals.post = await database.post.all.get();
    }
  }
  next();
})
// --------------------------------------------------
// context for use inside the backend editor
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
app.use("/tag", require("./tag"));
app.use("/", require("./page"));

module.exports = app;
