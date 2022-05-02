// --------------------------------------------------
// node modules
// --------------------------------------------------
const express = require("express");
const expressHandlebars = require("express-handlebars");
const path = require("path");
// --------------------------------------------------
// custom modules
// --------------------------------------------------
const config = require("../config.js");
const shared = require("../scripts/shared");
const database = require("../scripts/database")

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
    // the views directory needs to be reset since it will be overwritten after a frontend route call
    app.set("views", path.join(config.app.root, "views"));
    let engineBackend = expressHandlebars.create({
      // Set file extion from .handlebars to .hbs
      extname: ".hbs",
      // Not specified sites are rendered with default.hbs layout
      defaultView: "default",
      // Set the path for the layouts
      layoutsDir: path.join(__dirname, "../views/layouts/"),
      // Set the default layout pages are rendered in
      // Inside the "render" call another layout can be specified (res.render("index", {layout: "other"}))
      defaultLayout: "default",
      // Set the path of the partials
      partialsDir: path.join(config.app.root, "views/partials/"),
      // Globally available helpers
      helpers: require("../scripts/helper")
    });
    // create an express handlebars instance dedicated to the backend
    app.engine(".hbs", engineBackend.engine);
    // make the engine publically available, e.g. for rendering purposes
    app.locals.engineBackend = engineBackend;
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
    let engineFrontend = expressHandlebars.create({
      // Set file extion from .handlebars to .hbs
      extname: ".hbs",
      // Not specified sites are rendered with default.hbs layout
      defaultView: "default",
      // Set the path for the layouts
      layoutsDir: path.join(config.app.root, config.app.theme.path, config.app.theme.directory, "partner.elaskon.de-theme", "views/layouts"),
      // Set the default layout pages are rendered in
      // Inside the "render" call another layout can be specified (res.render("index", {layout: "other"}))
      defaultLayout: "default",
      // Set the path of the partials
      partialsDir: [path.join(config.app.root, "views/partials/"), path.join(config.app.root, config.app.theme.path, config.app.theme.directory, "partner.elaskon.de-theme", "views/partials")],
      // Globally available helpers
      helpers: require("../scripts/helper")
    });
    // create an express handlebars instance dedicated to the frontend
    app.engine(".hbs", engineFrontend.engine);
    // make the engine publically available, e.g. for rendering purposes
    app.locals.engineFrontend = engineFrontend;
    // proceed to the next middleware which does the actual routing
    next();
  });
  // the routing is done in separate files
  app.use("/", require("./frontend"));
};
