// --------------------------------------------------
// node modules
// --------------------------------------------------
import express from "express";
import path from "path";
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as config from "../config.js";
import * as shared from "../scripts/shared/index.js";
import * as database from "../scripts/database/index.js";
import * as engine from "../scripts/engine/index.js";
// --------------------------------------------------
// routes
// --------------------------------------------------
import backendRoute from "./backend/index.js";
import frontendRoute from "./frontend/index.js";
import apiRoute from "./api/index.js";
import signinRoute from "./functional/signin.js";
import signoutRoute from "./functional/signout.js";
import downloadRoute from "./functional/download.js";
import errorRoute from "./functional/error.js";
// --------------------------------------------------
// setup of routes
// --------------------------------------------------
export default function(app) {
  // ----------
  // global settings
  // set on every call
  // ----------
  // Set the file extension of views to look up to .hbs
  app.set("view engine", ".hbs");
  // media directory which is shared across frontend and backend
  app.use("/" + config.app.media.directory, express.static(path.join(config.app.media.path, config.app.media.directory)));
  // default settings
  // asset path
  app.use("/" + config.app.asset.directory, express.static(path.join(config.app.asset.path, config.app.asset.directory)));
  // views path
  app.set("views", path.join(config.app.root, "views"));
  // ----------
  // locales
  // ----------
  app.use(async function(req, res, next) {
    try {
      shared.debug("req.headers", req.headers)
      let locale = req.headers["accept-language"].split(",");
      shared.debug("locale", locale);
      let userAgent = req.headers["user-agent"];
      shared.debug("user agent", userAgent);
      req.session.locale = locale;
    } catch(error) {

    }
    if ("signin" in req.session) {
      // global boolean in session indicating that the client is signed in (backend or frontend)
      res.locals.signin = req.session.signin;
    }
    next();
  })
  // ----------
  // functional routes
  // ----------
  app.use("/signin", signinRoute);
  app.use("/signout", signoutRoute);
  app.use("/download", downloadRoute);
  // ----------
  // error handling
  // ----------
  app.use("/error", errorRoute);
  // ----------
  // api
  // ----------
  app.use("/api", apiRoute);
  global.engineInstance = {
    backend: engine.backend(),
    frontend: engine.frontend()
  };
  // ----------
  // backend
  // ----------
  // dedicated express handlebars engine for the backend
  app.use("/backend", function(req, res, next) {
    let regexUserAgent = /(?<browser>.*?)\s\((?<systemInformation>.*?)\)\s(?<platform>.*?)\s\((?<platformDetails>.*?)\)\s(?<extensions>.*)/g;
    // the views directory needs to be reset since it will be overwritten after a frontend route call
    app.set("views", path.join(config.app.root, "views"));
    // create an express handlebars instance dedicated to the backend
    app.engine(".hbs", engine.backend().engine);
    // global variable appInstance should only be used for rendering tasks
    global.appInstance = app;
    // proceed to the next middleware which does the actual routing
    next();
  });
  // the routing is done in separate files
  app.use("/backend", backendRoute);
  // ----------
  // frontend
  // ----------
  // make the assets folder defined in config.js available from outside
  app.use("/assets", express.static("content/themes/partner.elaskon.de-theme/assets"));
  // needs to be at the end, otherwise all requests are caught by the "/" path
  app.use("/", function(req, res, next) {
    // set the default views path to the /views directory inside the currently active theme folder
    app.set("views", path.join(config.app.root, config.app.theme.path, config.app.theme.directory, "partner.elaskon.de-theme", "views"));
    // create an express handlebars instance dedicated to the frontend
    app.engine(".hbs", engine.frontend().engine);
    // proceed to the next middleware which does the actual routing
    next();
  });
  // the routing is done in separate files
  app.use("/", frontendRoute);
};
