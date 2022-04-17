/*
Extracts and returns the SVG code of an SVG in the asset folder so it can be manipulated via CSS styles
Usage:
  {{{svg "[subpath inside assets directory]"}}}
*/

/*
built in modules
*/
const fs = require("fs");
const path = require("path");
/*
custom modules
*/
const config = require("../../config.js");


module.exports = function(subpath) {
  // construct the path of the assets directory
  let assetsPath = path.join(config.app.asset.path, config.app.asset.directory);
  // construct the path to the file
  let svgPath = path.join(assetsPath, subpath);
  try {
    // read the file content
    let svgContent = fs.readFileSync(svgPath, "utf8");
    // return the svg code to the layout engine
    return svgContent.toString();
  } catch(error) {
    return null;
  }
}
