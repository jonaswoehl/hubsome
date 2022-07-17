// --------------------------------------------------
// to do
// --------------------------------------------------
import * as file from "../file/index.js";
import * as shared from "../shared/index.js";
import fs from "fs";

export default function(type, options) {
  try {
    let uuid;
    let pathRequest;
    let resource;
    if ("resource" in options.hash) {
      resource = options.hash.resource
    } else if ("context" in options.data) {
      resource = options.data.context
    }
    if ("site_current" in options.data.root) {
      uuid = options.data.root.site_current.uuid
    }
    if ("uuid" in this) {
      uuid = this.uuid
    }
    if ("uuid" in options.hash) {
      uuid = options.hash.uuid
    }
    if (resource == "brand") {
      resource = "business";
      if ("_locals" in options.data.root && "brand" in options.data.root._locals && "business" in options.data.root._locals && options.data.root._locals.business !== null) {
        uuid = options.data.root._locals.brand.business.uuid;
      } else if ("brand" in options.data.root && "business" in options.data.root.brand && options.data.root.brand.business !== null) {
        uuid = options.data.root.brand.business.uuid
      }
    }
    if (resource == "core") {
  
    }
    let mediaPathRelative = "";
    switch (type) {
      case "cover":
        mediaExists("post")
        break;
      case "avatar":
        if ("resource" in options.hash) {
          mediaExists(resource)
        } else {
          mediaExists("advisor")
        }
        break;
      case "thumbnail":
        mediaExists("file")
        break;
      case "custom":
        mediaExists(resource)
        break;
      case "favicon":
        mediaPathRelative = "/media/core/favicon/favicon.png";
        break;
      case "signin_background":
        mediaPathRelative = `/media/core/signin/background_${options.hash.size}.png`
        break;
      default:
        break;
    }
    // returning of the resukt
    if ("format" in options.hash) {
      switch (options.hash.format) {
        case "url":
          return options.data.root.site.url.root.url + mediaPathRelative;
          break;
        case "base64":
          return "data:image/png;base64, " + fs.readFileSync(file.utility.makePathAbsolute(pathRequest, "media"), {
            encoding: "base64"
          })
          break;
        default:
          return mediaPathRelative;
          break;
      }
    } else {
      return mediaPathRelative;
    }
    // shared function that checks if the requested media is present
    function mediaExists(resource) {
      try {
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
      } catch(error) {
        return false
      }
    }
  } catch(error) {
    return false
  }
}
