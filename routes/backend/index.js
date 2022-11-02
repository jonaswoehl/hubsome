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
import cartRoute from "./cart.js";
import chatRoute from "./chat.js";
import codeSnippetRoute from "./code_snippet.js";
import cookieRoute from "./cookie.js";
import divisionRoute from "./division.js";
import emailRoute from "./email.js";
import fileRoute from "./file.js";
import localeRoute from "./locale.js";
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
// data defined in res.locals is available in every route from here
// --------------------------------------------------
router.use(async function(req, res, next) {
  // get the business that runs the plattform and write it to the session for displaying purpose
  let coreBusinessUuid = await database.setting.core.brand.getBusiness();
  class CoreInit {
    constructor() {
      this.brand = {
        business: null
      };
      this.link = {
        root: null
      };
      this.property = null;
    }
  }
  res.locals.core = new CoreInit();
  res.locals.core.brand.business = await database.business.data.get(coreBusinessUuid);
  res.locals.core.link.root = await database.setting.core.link.getRoot();
  res.locals.core.property = await database.setting.core.property.get();
  res.locals.terminology = await database.setting.core.terminology.get();
  class SiteInit {
    constructor() {
      this.url = {
        path: null,
        base: null
      }
    }
  }
  res.locals.site = new SiteInit();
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
    res.locals.session.user = await database.user.data.get(req.session.user.uuid);
    if (res.locals.session.user.role_uuid !== null) {
      res.locals.session.user.role = await database.role.data.get(res.locals.session.user.role_uuid);
      res.locals.session.user.component = await database.roleHasResource.component.getComponent(res.locals.session.user.role_uuid);
      res.locals.session.user.hasComponent = await database.roleHasResource.component.hasComponent(res.locals.session.user.role_uuid);
      res.locals.session.user.config = await database.user.config.get(res.locals.session.user.uuid);
    };
    // exit this middleware of app.use() and proceed to the next one
    next();
  } else {
    // ignore special cases to prevent infinite loops
    // case "/" is when the user filled out the sign in form and was redirected to the email confirmation
    // case "/signin" is when the user comes from the signin email with the signin link
    if (req.path === "/backend" || req.path === "/signin") {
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
        request: await getDataset("api", "request"),
      },
      business: {
        create: await getDataset("business", "create")
      },
      file: {
        upload: await getDataset("file", "upload")
      },
      member: {
        create: await getDataset("member", "create"),
        signin: await getDataset("member", "signin")
      },
      share: {
        create: await getDataset("share", "create"),
        view: await getDataset("share", "view")
      },
      user: {
        create: await getDataset("user", "create"),
        signin: await getDataset("user", "signin")
      }
    },
    sign_in: {
      advisor: sessionAdvisor,
      member: sessionMember,
      user: sessionUser
    }
  });
})

function getDataset(resource, event) {
  return new Promise(async function(resolve, reject) {
    try {
      const data = await database.history.all.getByResourceAndDate(resource, event, "current_month", "day");
      const previous = await database.history.all.getByResourceAndDate(resource, event, "previous_month", "day");
      const length = sumEventActions(data);
      const trend = ((length / sumEventActions(previous) * 100) - 100).toFixed(2);

      function sumEventActions(data) {
        let length = 0;
        Object.entries(data).forEach(function(item) {
          length += item[1].length
        })
        return length
      }
      resolve({
        data: data,
        previous: previous,
        length: length,
        trend: trend
      })
    } catch(error) {
      reject(error)
    }
  })
}


router.use("/advisor", advisorRoute);
router.use("/article", articleRoute);
router.use("/api", apiRoute);
router.use("/business", businessRoute);
router.use("/backup", backupRoute);
router.use("/cart", cartRoute);
router.use("/chat", chatRoute);
router.use("/code-snippet", codeSnippetRoute);
router.use("/cookie", cookieRoute);
router.use("/division", divisionRoute);
router.use("/email", emailRoute);
router.use("/file", fileRoute);
router.use("/locale", localeRoute);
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
export {getDataset}