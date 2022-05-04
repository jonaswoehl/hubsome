// --------------------------------------------------
// to do
// --------------------------------------------------
const file = require("../file");
const shared = require("../shared");
const fs = require("fs");

module.exports = function(type, options) {
  let uuid = this.uuid;
  let mediaPathRelative = "";
  switch (type) {
    case "cover":
      if (mediaExists("post")) {
        return mediaPathRelative
      }
      break;
    case "avatar":
      if (mediaExists("advisor")) {
        return mediaPathRelative
      }
      break;
    default:
      break;
  }
  return mediaPathRelative
  // shared function that checks if the requested media is present
  function mediaExists(resource) {
    pathRequest = file.utility.createMediaPathRelative(resource, uuid, type) + "/" + type + "_" + options.hash.size + ".png";
    if (fs.existsSync(file.utility.makePathAbsolute(pathRequest, "media"))) {
      mediaPathRelative = "/media" + pathRequest;
      return true
    } else {
      return false
    }
  }
}
