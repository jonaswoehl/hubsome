const url = require("url");
const path = require("path");
const config = require("../../config.js");
const shared = require("../../scripts/shared");

module.exports = function(subpath, options) {
  // called for backend route
  return url.resolve("/", path.join(config.app.asset.directory, subpath));
}
