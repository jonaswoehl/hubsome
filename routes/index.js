// --------------------------------------------------
// node modules
// --------------------------------------------------
const express = require("express");
const path = require("path");
// --------------------------------------------------
// custom modules
// --------------------------------------------------
const config = require("../config.js");
const shared = require("../scripts/shared");
const database = require("../scripts/database");
const engine = require("../scripts/engine");

// --------------------------------------------------
// setup of routes
// --------------------------------------------------
module.exports = function(app) {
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
  // functional routes
  // ----------
  app.use("/signin", require("./functional/signin.js"));
  app.use("/signout", require("./functional/signout.js"));
  app.use("/download", require("./functional/download.js"));
  // ----------
  // error handling
  // ----------
  app.use("/error", require("./functional/error.js"));
  // ----------
  // api
  // ----------
  app.use("/api", require("./api"));
  // ----------
  // backend
  // ----------
  // dedicated express handlebars engine for the backend
  app.use("/backend", function(req, res, next) {
    let regexUserAgent = /(?<browser>.*?)\s\((?<systemInformation>.*?)\)\s(?<platform>.*?)\s\((?<platformDetails>.*?)\)\s(?<extensions>.*)/g;
    shared.debug("user agent", req.headers["user-agent"])
    let userAgent = Array.from(req.headers["user-agent"].matchAll(regexUserAgent), function(item) {
      return item[1]
    });
    shared.debug("user agent array", Array.from(req.headers["user-agent"].matchAll(regexUserAgent)).length)
    // the views directory needs to be reset since it will be overwritten after a frontend route call
    app.set("views", path.join(config.app.root, "views"));
    // create an express handlebars instance dedicated to the backend
    app.engine(".hbs", engine.backend.engine);
    // global variable appInstance should only be used for rendering tasks
    global.appInstance = app;
    // proceed to the next middleware which does the actual routing
    next();
  });
  // the routing is done in separate files
  app.use("/backend", require("./backend"));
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
    app.engine(".hbs", engine.frontend.engine);
    // proceed to the next middleware which does the actual routing
    next();
  });
  // the routing is done in separate files
  app.use("/", require("./frontend"));
};
