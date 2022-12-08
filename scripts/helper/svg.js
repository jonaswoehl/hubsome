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
import NodeCache from "node-cache";
const cacheHelperSvgFrontend = new NodeCache();
const cacheHelperSvgBackend = new NodeCache();
let target = "frontend";


export default function(subpath, options) {
  // regex to evaluate, wether the helper was called from the backend or the frontend
  const regexTheme = /content\/themes/g;
  const regexMedia = /^\/media/g;
  const subPathIsMediaPath = regexMedia.test(subpath);
  console.log(`SVG subpath is media path: ${subPathIsMediaPath} (${subpath})`)
  // initialize the variable that will hold the relative path (to the app) of the svg to read
  // default
  // called from backend
  let assetsPath = path.join(config.app.asset.path, config.app.asset.directory);
  // check if the helper was called from the frontend or the backend to construct the correct file path
  // check if options object exists to allow calling the helper from outside of views
  if (options && "data" in options && "root" in options.data && "themePath" in options.data.root) {
    // theme path was provided when compiling the template
    assetsPath = path.join(options.data.root.themePath, "assets")
  } else if (options && "data" in options && "exphbs" in options.data && "exphbs" in options.data && regexTheme.test(options.data.exphbs.filePath) == true) {
    // called from frontend
    // extract the relative path from the absolute path of the rendered layout and cut off all unnecessary directories
    const regexViews = /\/views.*/g;
    const regexExtension = /\/extensions.*/g;
    assetsPath = options.data.exphbs.filePath.replace(config.app.root + "/", "");
    if (regexViews.test(options.data.exphbs.filePath)) {
      assetsPath = assetsPath.replace(regexViews, "");
    } else if (regexExtension.test(options.data.exphbs.filePath)) {
      assetsPath = assetsPath.replace(regexExtension, "");
    }
    assetsPath = path.join(assetsPath, "assets")
  } else {
    target = "backend"
  }
  // construct the path to the file
  const svgPath = subPathIsMediaPath ? file.utility.makePathAbsolute(subpath.replace(regexMedia, ""), "media") : path.join(assetsPath, subpath);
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
    Object.keys(options.hash).forEach(function(item) {
      const regexData = /data-/gm;
      if (item.match(regexData)) {
        svgAttributes += `${item}="${options.hash[item]}" `
      }
    })
    // return the svg code to the layout engine
    return svgContent.replace(/<svg/g, "<svg " + svgAttributes + " ");
  } catch(error) {
    return null;
  }
}
