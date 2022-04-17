const url = require("url");
const path = require("path");
const config = require("../../config.js");

module.exports = function(subpath) {
  return url.resolve(config.app.url + "/", path.join(config.app.asset.directory, subpath));
}
