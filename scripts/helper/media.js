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
    let resource = null;
    let pathRelative = "";
    if ("resource" in options.hash) {
      resource = options.hash.resource
    } else if ("context" in options.data) {
      resource = options.data.context
    } else if ("context" in options.data.root) {
      resource = options.data.root.context
    }
    if ("site" in options.data.root && "current" in options.data.root.site) {
      uuid = options.data.root.site.current.uuid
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
        if (resource !== null) {
          mediaExists(resource)
        } else {
          mediaExists("advisor")
        }
        break;
      case "thumbnail":
        mediaExists("file")
        break;
      case "custom":
        if ("path" in options.hash) {
          pathRelative = options.hash.path
        }
        mediaExists(resource, pathRelative)
        break;
      case "favicon":
        mediaPathRelative = "/media/core/favicon/favicon.png";
        break;
      case "signin_background":
        mediaPathRelative = `/media/core/signin/background_${options.hash.size}.webp`
        break;
      default:
        break;
    }
    // returning of the resukt
    if ("format" in options.hash) {
      switch (options.hash.format) {
        case "url":
          return options.data.root.site.url.root.url + mediaPathRelative;
        case "base64":
          return "data:image/webp;base64, " + fs.readFileSync(file.utility.makePathAbsolute(pathRequest, "media"), {
            encoding: "base64"
          })
        default:
          return mediaPathRelative;
      }
    } else {
      return mediaPathRelative;
    }
    // shared function that checks if the requested media is present
    function mediaExists(resource, pathRelative) {
      try {
        switch (type) {
          case "custom":
            if ("size" in options.hash) {
              pathRequest = file.utility.createMediaPathRelative(resource, uuid, type) + pathRelative + "/" + options.hash.name + "_" + options.hash.size + ".webp";
            } else {
              pathRequest = `${file.utility.createMediaPathRelative(resource, uuid, type)}${pathRelative}/${options.hash.name}.webp`;
            }
            break;
          default:
            if ("size" in options.hash) {
              pathRequest = file.utility.createMediaPathRelative(resource, uuid, type) + "/" + type + "_" + options.hash.size + ".webp";
            } else {
              pathRequest = file.utility.createMediaPathRelative(resource, uuid, type) + "/" + type + ".webp";
            }
            break;
        }
        if (fs.existsSync(file.utility.makePathAbsolute(pathRequest, "media"))) {
          mediaPathRelative = "/media" + pathRequest;
          return true
        } else if (fs.existsSync(file.utility.makePathAbsolute(pathRequest.replace(".webp", ".png"), "media"))) {
          mediaPathRelative = "/media" + pathRequest.replace(".webp", ".png");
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
