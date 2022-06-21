// --------------------------------------------------
// to do
// --------------------------------------------------
import * as file from "../file/index.js";
import * as shared from "../shared/index.js";
import fs from "fs";

export default function(type, options) {
  let uuid;
  let pathRequest;
  if ("site_current" in options.data.root) {
    uuid = options.data.root.site_current.uuid
  }
  if ("uuid" in this) {
    uuid = this.uuid
  }
  if ("uuid" in options.hash) {
    uuid = options.hash.uuid
  }
  let mediaPathRelative = "";
  switch (type) {
    case "cover":
      if (mediaExists("post")) {
        return mediaPathRelative
      }
      break;
    case "avatar":
      if ("resource" in options.hash) {
        if (mediaExists(options.hash.resource)) {
          return mediaPathRelative
        }
      }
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
