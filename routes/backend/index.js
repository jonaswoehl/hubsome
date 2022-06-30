// --------------------------------------------------
// built in modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";
import * as core from "../../scripts/database/setting/core/index.js";
import * as email from "../../scripts/email/index.js";
import * as shared from "../../scripts/shared/index.js";
// --------------------------------------------------
// routes
// --------------------------------------------------
import advisorRoute from "./advisor.js";
import apiRoute from "./api.js";
import articleRoute from "./article.js";
import backupRoute from "./backup.js";
import businessRoute from "./business.js";
import codeSnippetRoute from "./code_snippet.js";
import divisionRoute from "./division.js";
import emailRoute from "./email.js";
import fileRoute from "./file.js";
import memberRoute from "./member.js";
import membershipRoute from "./membership.js";
import navigationRoute from "./navigation.js";
import pageRoute from "./page.js";
import postRoute from "./post.js";
import inquiryRoute from "./inquiry.js";
import roleRoute from "./role.js";
import settingRoute from "./setting.js";
import signinRoute from "./signin.js";
import tagRoute from "./tag.js";
import userRoute from "./user.js";

// --------------------------------------------------
// check for active resources and update their data
// executes on every call of https://partner.elaskon.de/[...]
// --------------------------------------------------
router.use(async function(req, res, next) {
  // global boolean in session indicating that the client is signed in (backend or frontend)
  res.locals.signin = req.session.signin;
  if (req.session.signin) {
    if ("user" in req.session) {
      // update the session data to reflect backend changes immediately
      req.session.user = await database.user.data.get(req.session.user.uuid);
    }
  }
  // exit this middleware of app.use() and proceed to the next one
  next();
})

// --------------------------------------------------
// data defined in res.locals is available in every route from here
// --------------------------------------------------
router.use(async function(req, res, next) {
  res.locals.core = {};
  // get the business that runs the plattform and write it to the session for displaying purpose
  let coreBusinessUuid = await database.setting.core.brand.getBusiness();
  res.locals.core.brand = {};
  res.locals.core.brand.business = await database.business.data.get(coreBusinessUuid);
  res.locals.core.link = {};
  res.locals.core.link.root = await database.setting.core.link.getRoot();
  res.locals.terminology = await database.setting.core.terminology.get();
  res.locals.core.property = await database.setting.core.property.get();
  res.locals.site = {};
  res.locals.site.url = {};
  res.locals.site.url.path = req.path;
  res.locals.site.url.base = req.baseUrl;
  next();
})

// --------------------------------------------------
// check if the user has an active and signed in session
// executes on every call of https://partner.elaskon.de/backend/[...]
// --------------------------------------------------
router.use(async function(req, res, next) {
  // if the user is already signed
  if (req.session.user) {
    // update the role of a user on every call to make sure that changed roles take effect immediately
    let userData = await database.user.data.get(req.session.user.uuid);
    if (userData.role_uuid !== null) {
      req.session.user.role = await database.role.data.get(userData.role_uuid);
      req.session.user.component = await database.roleHasResource.component.getComponent(userData.role_uuid);
      req.session.user.hasComponent = await database.roleHasResource.component.hasComponent(userData.role_uuid);
      req.session.user.config = await database.user.config.get(req.session.user.uuid);
    };
    // exit this middleware of app.use() and proceed to the next one
    next();
  } else {
    // ignore special cases to prevent infinite loops
    // case "/" is when the user filled out the sign in form and was redirected to the email confirmation
    // case "/signin" is when the user comes from the signin email with the signin link
    if (req.path === "/backend" || req.path === "/signin") {
      // exit this middleware of app.use() and proceed to the next one
      next();
    } else {
      // redirect to the landing page to enforce the sign in
      res.redirect("/backend/signin");
    }
  }
})

// --------------------------------------------------
// dashboard
// --------------------------------------------------
router.get("/", async function(req, res) {
  let sessionUser = await database.session.all.getResource("user");
  let sessionMember = await database.session.all.getResource("member");
  let sessionAdvisor = await database.session.all.getResource("advisor");
  // api
  let historyApiRequest = await database.history.all.getByResourceAndDate("api", "inquiry", "current_month", "day");
  let historyApiRequestPrevious = await database.history.all.getByResourceAndDate("api", "inquiry", "previous_month", "day");
  let historyApiRequestLength = sumEventActions(historyApiRequest);
  let historyApiRequestLengthPrevious = sumEventActions(historyApiRequestPrevious);
  // ----------
  // growth
  // ----------
  // business
  let historyBusinessCreate = await database.history.all.getByResourceAndDate("business", "create", "current_month", "day");
  let historyBusinessCreatePrevious = await database.history.all.getByResourceAndDate("business", "create", "previous_month", "day");
  let historyBusinessCreateLength = sumEventActions(historyBusinessCreate);
  let historyBusinessCreateLengthPrevious = sumEventActions(historyBusinessCreatePrevious);
  // member
  let historyMemberCreate = await database.history.all.getByResourceAndDate("member", "create", "current_month", "day");
  let historyMemberCreatePrevious = await database.history.all.getByResourceAndDate("member", "create", "previous_month", "day");
  let historyMemberCreateLength = sumEventActions(historyMemberCreate);
  let historyMemberCreateLengthPrevious = sumEventActions(historyMemberCreatePrevious);
  // ----------
  // share
  // ----------
  // share
  let historyShareCreate = await database.history.all.getByResourceAndDate("share", "create", "current_month", "day");
  let historyShareCreatePrevious = await database.history.all.getByResourceAndDate("share", "create", "previous_month", "day");
  let historyShareCreateLength = sumEventActions(historyShareCreate);
  let historyShareCreateLengthPrevious = sumEventActions(historyShareCreatePrevious);
  // file
  let historyFileUpload = await database.history.all.getByResourceAndDate("file", "upload", "current_month", "day");
  let historyFileUploadPrevious = await database.history.all.getByResourceAndDate("file", "upload", "previous_month", "day");
  let historyFileUploadLength = sumEventActions(historyFileUpload);
  let historyFileUploadLengthPrevious = sumEventActions(historyFileUploadPrevious);
  // ----------
  // usage
  // ----------
  // member
  let historyMemberSignin = await database.history.all.getByResourceAndDate("member", "signin", "current_month", "day");
  let historyMemberSigninPrevious = await database.history.all.getByResourceAndDate("member", "signin", "previous_month", "day");
  let historyMemberSigninLength = sumEventActions(historyMemberSignin);
  let historyMemberSigninLengthPrevious = sumEventActions(historyMemberSigninPrevious);
  // user
  let historyUserSignin = await database.history.all.getByResourceAndDate("user", "signin", "current_month", "day");
  let historyUserSigninPrevious = await database.history.all.getByResourceAndDate("user", "signin", "previous_month", "day");
  let historyUserSigninLength = sumEventActions(historyUserSignin);
  let historyUserSigninLengthPrevious = sumEventActions(historyUserSigninPrevious);
  // ----------
  // performance
  // ----------
  // generic function that iterates over all dates of a history item and returns the sum of data entries
  function sumEventActions(data) {
    let length = 0;
    Object.entries(data).forEach(function(item) {
      length += item[1].length
    })
    return length;
  }
  res.render("site/index", {
    title: [{
      name: "Dashboard",
      link: "/backend/dashboard"
    }],
    style: {
      content: {
        header: {
          visible: false
        }
      }
    },
    history: {
      api: {
        inquiry: {
          data: historyApiRequest,
          previous: historyApiRequestPrevious,
          length: historyApiRequestLength,
          trend: ((historyApiRequestLength / historyApiRequestLengthPrevious * 100) - 100).toFixed(2)
        },
      },
      business: {
        create: {
          data: historyBusinessCreate,
          previous: historyBusinessCreatePrevious,
          length: historyBusinessCreateLength,
          trend: ((historyBusinessCreateLength / historyBusinessCreateLengthPrevious * 100) - 100).toFixed(2)
        }
      },
      file: {
        upload: {
          data: historyFileUpload,
          previous: historyFileUploadPrevious,
          length: historyFileUploadLength,
          trend: ((historyFileUploadLength / historyFileUploadLengthPrevious * 100) - 100).toFixed(2)
        }
      },
      member: {
        create: {
          data: historyMemberCreate,
          previous: historyMemberCreatePrevious,
          length: historyShareCreateLength,
          trend: ((historyShareCreateLength / historyShareCreateLengthPrevious * 100) - 100).toFixed(2)
        },
        signin: {
          data: historyMemberSignin,
          previous: historyMemberSigninPrevious,
          length: historyMemberSigninLength,
          trend: ((historyMemberSigninLength / historyMemberSigninLengthPrevious * 100) - 100).toFixed(2)
        }
      },
      share: {
        create: {
          data: historyShareCreate,
          previous: historyShareCreatePrevious,
          length: historyShareCreateLength,
          trend: ((historyShareCreateLength / historyShareCreateLengthPrevious * 100) - 100).toFixed(2)
        }
      },
      user: {
        signin: {
          data: historyUserSignin,
          previous: historyUserSigninPrevious,
          length: historyUserSigninLength,
          trend: ((historyUserSigninLength / historyUserSigninLengthPrevious * 100) - 100).toFixed(2)
        }
      }
    },
    sign_in: {
      advisor: sessionAdvisor,
      member: sessionMember,
      user: sessionUser
    }
  });
})


router.use("/advisor", advisorRoute);
router.use("/article", articleRoute);
router.use("/api", apiRoute);
router.use("/business", businessRoute);
router.use("/backup", backupRoute);
router.use("/code-snippet", codeSnippetRoute);
router.use("/division", divisionRoute);
router.use("/email", emailRoute);
router.use("/file", fileRoute);
router.use("/member", memberRoute);
router.use("/membership", membershipRoute);
router.use("/navigation", navigationRoute);
router.use("/page", pageRoute);
router.use("/post", postRoute);
router.use("/inquiry", inquiryRoute);
router.use("/role", roleRoute);
router.use("/signin", signinRoute);
router.use("/tag", tagRoute);
router.use("/user", userRoute);
router.use("/setting", settingRoute);

export default router;