// some text here

const express = require("express");
const expressHandlebars = require("express-handlebars");
const bodyParser = require("body-parser");
const app = express();
const server = require("http").createServer(app);
const path = require("path");
const config = require("./config");

const shared = require("./scripts/shared");

// --------------------------------------------------
// App initiliazation
// Registering of view engine
// --------------------------------------------------

// allows for getting data of html forms (e.g. email address on signin)
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({
  extended: true
}));

app.engine(".hbs", expressHandlebars.engine({
  // Set file extion from .handlebars to .hbs
  extname: ".hbs",
  // Not specified sites are rendered with default.hbs layout
  defaultView: "default",
  // Set the path for the layouts
  layoutsDir: path.join(__dirname, "views/layouts/"),
  // Set the default layout pages are rendered in
  // Inside the "render" call another layout can be specified (res.render("index", {layout: "other"}))
  defaultLayout: "frontend",
  // Set the path of the partials
  partialsDir: path.join(__dirname, "views/partials/"),
  // Globally available helpers
  helpers: require("./scripts/helper")
}));

// Set the file extension of views to look up to .hbs
app.set("view engine", ".hbs");

// make the assets folder defined in config.js available from outside
app.use("/" + config.app.asset.directory, express.static(path.join(config.app.asset.path, config.app.asset.directory)));
// make the assets folder defined in config.js available from outside
app.use("/" + config.app.media.directory, express.static(path.join(config.app.media.path, config.app.media.directory)));

// session needs to be defined before the routes so it is available for them
require("./scripts/session/setup")(app);

// sockets need to be defined before the routes so they are available for them
require("./scripts/socket/setup/connection")(app, server);

// routing is configured in the routes directory
require("./routes")(app);

// global variable appInstance should only be used for rendering tasks
global.appInstance = app;

// --------------------------------------------------
// Starting the app
// --------------------------------------------------
server.listen(config.app.port, function() {
  console.log("Example app listening at port: " + config.app.port);
})
