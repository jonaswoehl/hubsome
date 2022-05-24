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
    case "thumbnail":
      if (mediaExists("file")) {
        return mediaPathRelative
      }
      break;
    case "custom":
      if (mediaExists(options.hash.resource)) {
        return mediaPathRelative
      }
      break;
    case "favicon":
      return "/media/core/favicon/favicon.png";
      break;
    default:
      break;
  }
  return mediaPathRelative;
  // shared function that checks if the requested media is present
  function mediaExists(resource) {
    switch (type) {
      case "custom":
        if ("size" in options.hash) {
          pathRequest = file.utility.createMediaPathRelative(resource, uuid, type) + "/" + options.hash.name + "_" + options.hash.size + ".png";
        } else {
          pathRequest = file.utility.createMediaPathRelative(resource, uuid, type) + "/" + options.hash.name;
        }
        break;
      default:
        if ("size" in options.hash) {
          pathRequest = file.utility.createMediaPathRelative(resource, uuid, type) + "/" + type + "_" + options.hash.size + ".png";
        } else {
          pathRequest = file.utility.createMediaPathRelative(resource, uuid, type) + "/" + type + ".png";
        }
        break;
    }
    if (fs.existsSync(file.utility.makePathAbsolute(pathRequest, "media"))) {
      mediaPathRelative = "/media" + pathRequest;
      return true
    } else {
      return false
    }
  }
}
