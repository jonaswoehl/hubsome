import path from "path";
import * as config from "../../config.js";
import expressHandlebars from "express-handlebars";
import * as helperFrontend from "../../content/themes/partner.elaskon.de-theme/helpers/index.js";
import * as helperBackend from "../helper/index.js";
const themeId = "partner.elaskon.de-theme";

const frontend = expressHandlebars.create({
  // Set file extion from .handlebars to .hbs
  extname: ".hbs",
  // Not specified sites are rendered with default.hbs layout
  defaultView: "default",
  // Set the path for the layouts
  layoutsDir: path.join(config.app.root, config.app.theme.path, config.app.theme.directory, themeId, "views/layouts"),
  // Set the default layout pages are rendered in
  // Inside the "render" call another layout can be specified (res.render("index", {layout: "other"}))
  defaultLayout: "default",
  // Set the path of the partials
  partialsDir: [path.join(config.app.root, "views/partials/"), path.join(config.app.root, config.app.theme.path, config.app.theme.directory, themeId, "views/partials")],
  // Globally available helpers
  helpers: {...helperBackend, ...helperFrontend}
});
  

const backend = expressHandlebars.create({
  // Set file extion from .handlebars to .hbs
  extname: ".hbs",
  // Not specified sites are rendered with default.hbs layout
  defaultView: "default",
  // Set the path for the layouts
  layoutsDir: path.join(config.app.root, "views/layouts/"),
  // Set the default layout pages are rendered in
  // Inside the "render" call another layout can be specified (res.render("index", {layout: "other"}))
  defaultLayout: "default",
  // Set the path of the partials
  partialsDir: path.join(config.app.root, "views/partials/"),
  // Globally available helpers
  helpers: helperBackend
});

export {backend, frontend, helperBackend, helperFrontend}