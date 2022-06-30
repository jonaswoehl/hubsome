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
  shared.debug("req.headers", req.headers)
  let locale = req.headers["accept-language"].split(",");
  shared.debug("locale", locale);
  let userAgent = req.headers["user-agent"];
  shared.debug("user agent", userAgent);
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
  // exit this middleware and proceed to the next one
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
  let navigation = await database.navigation.all.getByResourceGroup("frontend")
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
      res.locals.member = req.session.member;
      res.locals.member.business = await database.business.data.get(req.session.member.business_uuid);
      res.locals.member.advisor = await database.businessHasResource.advisor.getAdvisor(req.session.member.business_uuid);
      if (res.locals.member.advisor !== null && res.locals.member.advisor.length > 0) {
        await Promise.all(res.locals.member.advisor.map(async function(item) {
          item.business = await database.business.data.get(item.business_uuid)
        }))
      }
      // ----------
      // membership
      // ----------
      res.locals.member.membership = await database.membership.data.get(req.session.member.business.membership_uuid);
      let filePath = "/";
      if (req.query.path) {
        filePath = req.query.path
      }
      // ----------
      // files
      // ----------
      res.locals.member.file = await database.fileHasResource.membership.getFileByPath(req.session.member.business.membership_uuid, filePath);
      if (res.locals.member.file !== null && res.locals.member.file.length > 0) {
        await Promise.all(res.locals.member.file.map(async function(item) {
          item.advisor = await database.fileHasResource.advisor.getAdvisor(item.uuid)
        }))
      }
      // ----------
      // posts
      // ----------
      // get only the posts available for the membership
      res.locals.member.post = await database.postHasResource.membership.getPost(req.session.member.business.membership_uuid);
      // extend the post data
      if (res.locals.member.post !== null && res.locals.member.post.length > 0) {
        await Promise.all(res.locals.member.post.map(async function(item) {
          item.tag = await database.postHasResource.tag.getTag(item.uuid);
          item.user = await database.postHasResource.user.getUser(item.uuid);
        }));
      }
      // ----------
      // inquiries
      // ----------
      // get all inquiries linked to the member
      let memberInquiry = await database.inquiryHasResource.member.getInquiry(req.session.member.uuid);
      // make sure there is at least on inquiry to prevent crashes
      if (memberInquiry !== null && memberInquiry.length > 0) {
        // iterate over all the inquiries
        await Promise.all(memberInquiry.map(async function(item) {
          // extend each conversation item
          await Promise.all(item.conversation.map(async function(conversationItem) {
            conversationItem.sender.data = await database[conversationItem.sender.resource].data.get(conversationItem.sender.uuid)
          }));
          // get the advisors linked to the inquiry item
          item.advisor = await database.inquiryHasResource.advisor.getAdvisor({
            inquiry_uuid: item.uuid
          });
        }))
      };
      res.locals.member.inquiry = memberInquiry;
      // ----------
      // pages
      // ----------
      res.locals.member.page = await database.page.all.get();
      // ----------
      // articles
      // ----------
      res.locals.member.article = await database.article.all.get();
      res.locals.member.article_group = await database.setting.core.article.getGroupAll({
        extend: {
          article: true
        }
      })
    }
    // --------------------
    // advisor
    // --------------------
    if (req.session.advisor) {
      res.locals.advisor = await database.advisor.data.get(req.session.advisor.uuid);
      res.locals.advisor.business = await database.businessHasResource.advisor.getBusiness(req.session.advisor.uuid);
      // ----------
      // files
      // ----------
      let filePath = "/";
      if (req.query.path) {
        filePath = req.query.path
      }
      res.locals.advisor.file = await database.file.all.getByPath(filePath);
      if (res.locals.advisor.file !== null && res.locals.advisor.file.length > 0) {
        await Promise.all(res.locals.advisor.file.map(async function(item) {
          item.advisor = await database.fileHasResource.advisor.getAdvisor(item.uuid)
        }))
      }
      // ----------
      // articles
      // ----------
      res.locals.advisor.article = await database.article.all.get();
      res.locals.advisor.article_group = await database.setting.core.article.getGroupAll({
        extend: {
          article: true
        }
      })
      res.locals.advisor.page = await database.page.all.get();
      res.locals.advisor.post = await database.post.all.get();
    }
  }
  next();
})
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
