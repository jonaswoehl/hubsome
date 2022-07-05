// --------------------------------------------------
// node modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
import path from "path";
import fs from "fs";
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";
import * as shared from "../../scripts/shared/index.js";
import * as config from "../../config.js";
import * as file from "../../scripts/file/index.js";
import * as route from "../../scripts/route/index.js";
// --------------------------------------------------
// routes
// --------------------------------------------------
import pageRoute from "./page.js";
import postRoute from "./post.js";
import shareRoute from "./share.js";
import tagRoute from "./tag.js";

// --------------------------------------------------
// check for active resources and update their data
// executes on every call of https://partner.elaskon.de/[...]
// --------------------------------------------------
router.use(async function(req, res, next) {
  try {
    shared.debug("req.headers", req.headers)
    let locale = req.headers["accept-language"].split(",");
    shared.debug("locale", locale);
    let userAgent = req.headers["user-agent"];
    shared.debug("user agent", userAgent);
  } catch(error) {

  }
  if ("signin" in req.session) {
  // global boolean in session indicating that the client is signed in (backend or frontend)
  res.locals.signin = req.session.signin;
  }
  next();
})

// --------------------------------------------------
// data defined in res.locals is available in every route from here
// --------------------------------------------------
router.use(async function(req, res, next) {
  res.locals.connection = {
    request: {
      original_url: req.originalUrl,
      base_url: req.baseUrl,
      query: req.query
    }
  }
  // get the business that runs the plattform and write it to the session for displaying purpose
  let coreBusinessUuid = await database.setting.core.brand.getBusiness();
  let settingCoreLink = await database.setting.core.link.get();
  res.locals.brand = {
    business: await database.business.data.get(coreBusinessUuid),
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
      // --------------------
      // member
      // --------------------
      if (req.session.member) {
        // extend res.locals with the member specific context
        await route.context.getMember(req.session.member.uuid, res.locals, {
          file_path: "path" in req.query ? req.query.path : null
        })
      }
    }
    // --------------------
    // advisor
    // --------------------
    if (req.session.advisor) {
      // extend res.locals with the advisor specific context
      await route.context.getAdvisor(req.session.advisor.uuid, res.locals, {
        file_path: "path" in req.query ? req.query.path : null
      })
    }
    next();
  });
// --------------------------------------------------
// context for use inside the backend editor
// --------------------------------------------------
router.use(function(req, res, next) {
  // construct the data that will be available for the user
  // can be used inside the backend when writing pages and posts
  let context = {
    advisor: res.locals.advisor,
    article_group: res.locals.article_group,
    member: res.locals.member,
    membership: res.locals.membership,
    page: res.locals.page
  };
  // make the data available for all routes from here
  req.app.locals.context = context;
  next();
})

// --------------------------------------------------
// handling of functional routes
// --------------------------------------------------
router.use("/share", shareRoute);
router.use("/post", postRoute);
router.use("/tag", tagRoute);
router.use("/", pageRoute);

export default router;
