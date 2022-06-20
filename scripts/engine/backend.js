import path from "path";
import * as config from "../../config.js";
import expressHandlebars from "express-handlebars";
import * as helper from "../helper/index.js";

export default function() {
  return expressHandlebars.create({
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
    helpers: Object.assign({}, helper)
  });
}
