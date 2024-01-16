// --------------------------------------------------
// Extracts and returns the SVG code of an SVG in the asset folder so it can be manipulated via CSS styles
// Usage:
//  {{{svg "[subpath inside assets directory]"}}}
// --------------------------------------------------

// --------------------------------------------------
// built in modules
// --------------------------------------------------
import fs from "fs";
import path from "path";
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as config from "../../config.js";
import * as file from "../../scripts/file/index.js";
const cacheHelperSvgFrontend = new Map();
const cacheHelperSvgBackend = new Map();
let target = "frontend";


export default function (subpath, options) {
    // regex to evaluate, wether the helper was called from the backend or the frontend
    const regexPathAbsolute = new RegExp("^" + config.app.root, "gm");
    const regexMedia = /^\/media/g;
    const subPathIsMediaPath = regexMedia.test(subpath);
    // initialize the variable that will hold the relative path (to the app) of the svg to read
    // default
    // called from backend
    let assetsPath = path.join(config.app.asset.path, config.app.asset.directory);
    // check if the helper was called from the frontend or the backend to construct the correct file path
    // check if options object exists to allow calling the helper from outside of views
    switch (options.data.engine.identifier) {
        case "frontend":
            // called from frontend
            // extract the relative path from the absolute path of the rendered layout and cut off all unnecessary directories
            const regexViews = /\/views.*/g;
            const regexExtension = /\/extensions.*/g;
            assetsPath = options.data.theme.path.replace(config.app.root + "/", "");
            if (regexViews.test(options.data.theme.path)) {
                assetsPath = assetsPath.replace(regexViews, "");
            } else if (regexExtension.test(options.data.theme.path)) {
                assetsPath = assetsPath.replace(regexExtension, "");
            }
            assetsPath = path.join(assetsPath, "assets")
            break;
        default:
            // theme path was provided when compiling the template
            target = "backend";
            break;
    }
    // construct the path to the file
    let svgPath = subPathIsMediaPath ? file.utility.makePathAbsolute(subpath.replace(regexMedia, ""), "media") : path.join(assetsPath, subpath);
    if (regexPathAbsolute.test(subpath) === true) {
        svgPath = subpath;
    }
    try {
        const cacheTarget = target === "frontend" ? cacheHelperSvgFrontend : cacheHelperSvgBackend;
        const svgCached = cacheTarget.get(svgPath);
        const svgContent = svgCached !== undefined ? svgCached : fs.readFileSync(svgPath, "utf8");
        cacheTarget.set(svgPath, svgContent)
        let svgAttributes = "";
        if (options.hash.id) {
            svgAttributes += `id="${options.hash.id}"`
        }
        if (options.hash.class) {
            svgAttributes += `class="${options.hash.class}"`
        }
        if (options.hash.style) {
            svgAttributes += `style="${options.hash.style}"`
        }
        Object.keys(options.hash).forEach(function (item) {
            const regexData = /data-/gm;
            if (item.match(regexData)) {
                svgAttributes += `${item}="${options.hash[item]}" `
            }
        })
        // return the svg code to the layout engine
        return svgContent.replace(/<svg/g, "<svg " + svgAttributes + " ");
    } catch (error) {
        return null;
    }
}
