// --------------------------------------------------
// built in modules
// --------------------------------------------------
const express = require("express");
var app = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
const database = require("../../scripts/database");
const shared = require("../../scripts/shared");

// --------------------------------------------------
// check for active resources and update their data
// executes on every call of https://partner.elaskon.de/[...]
// --------------------------------------------------
app.use(async function(req, res, next) {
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
app.use(async function(req, res, next) {
  res.locals.core = {};
  // get the business that runs the plattform and write it to the session for displaying purpose
  let coreBusinessUuid = await database.setting.core.brand.getBusiness();
  res.locals.core.brand = {};
  res.locals.core.brand.business = await database.business.data.get(coreBusinessUuid);
  res.locals.core.link = {};
  res.locals.core.link.root = await database.setting.core.link.getRoot();
  res.locals.terminology = await database.setting.core.terminology.get();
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
app.use(async function(req, res, next) {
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
    // case "/signin/backend" is when the user comes from the signin email with the signin link
    if (req.path === "/" || req.path === "/signin/backend") {
      // exit this middleware of app.use() and proceed to the next one
      next();
    } else {
      // redirect to the landing page to enforce the sign in
      res.redirect("/backend");
    }
  }
})

// --------------------------------------------------
// handling of requests via https://partner.elaskon.de/backend
// --------------------------------------------------
app.get("/", async function(req, res) {
  if (req.session.user) {
    // if the user is signed in already the landingpage is skipped and the dashboard is rendered
    res.redirect("/backend/dashboard");
  } else {
    // get the business that runs the plattform and write it to the session for displaying purpose
    let coreBusinessUuid = await database.setting.core.brand.getBusiness();
    res.render("backend/index", {
      layout: "site",
      setting: {
        core: {
          brand: {
            business: await database.business.data.get(coreBusinessUuid)
          },
          link: {
            root: await database.setting.core.link.getRoot()
          }
        }
      }
    });
  }
})


app.use("/advisor", require("./advisor"));
app.use("/api", require("./api"));
app.use("/business", require("./business"));
app.use("/backup", require("./backup"));
app.use("/dashboard", require("./dashboard"));
app.use("/code-snippet", require("./code_snippet"));
app.use("/division", require("./division"));
app.use("/email", require("./email"));
app.use("/file", require("./file"));
app.use("/member", require("./member"));
app.use("/membership", require("./membership"));
app.use("/navigation", require("./navigation"));
app.use("/page", require("./page"));
app.use("/post", require("./post"));
app.use("/role", require("./role"));
app.use("/tag", require("./tag"));
app.use("/user", require("./user"));
app.use("/setting", require("./setting"));

module.exports = app;
