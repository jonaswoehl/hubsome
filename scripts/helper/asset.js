const url = require("url");
const path = require("path");
const config = require("../../config.js");

module.exports = function(subpath) {
  return url.resolve("/", path.join(config.app.asset.directory, subpath));
}
