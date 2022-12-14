import path from "path";
import * as config from "../../../config.js";
import expressHandlebars from "express-handlebars";
import * as helperBackend from "../../helper/index.js";
import * as coreCache from "../cache/index.js";
const core = {
    cache: coreCache
}
let frontend = null;
let helperFrontend = null;

function initializeFrontend() {
    try {
        const themeActive = core.cache.theme.get("data");
        helperFrontend = core.cache.theme.get("helper");
        frontend = expressHandlebars.create({
            // Set file extion from .handlebars to .hbs
            extname: ".hbs",
            // Not specified sites are rendered with default.hbs layout
            defaultView: "default",
            // Set the path for the layouts
            layoutsDir: path.join(config.app.root, config.app.theme.path, config.app.theme.directory, themeActive.file.name, "views/layouts"),
            // Set the default layout pages are rendered in
            // Inside the "render" call another layout can be specified (res.render("index", {layout: "other"}))
            defaultLayout: "default",
            // Set the path of the partials
            partialsDir: path.join(config.app.root, config.app.theme.path, config.app.theme.directory, themeActive.file.name, "views/partials"),
            // Globally available helpers
            helpers: {...helperBackend, ...helperFrontend},
            runtimeOptions: {
                data: {
                    engine: "frontend"
                }
            }
        })
    } catch(error) {
        throw error
    }
}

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
    helpers: helperBackend,
    runtimeOptions: {
        data: {
            engine: "backend"
        }
    }
});

export {backend, frontend, helperBackend, helperFrontend, initializeFrontend}
