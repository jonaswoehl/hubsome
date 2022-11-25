// --------------------------------------------------
// to do
// --------------------------------------------------
import * as file from "../file/index.js";
import * as shared from "../shared/index.js";
import fs from "fs";
import { cache as cacheCore } from "../core/cache/core.js"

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
        mediaExists("post", pathRelative)
        break;
      case "avatar":
        if (resource !== null) {
          mediaExists(resource, pathRelative)
        } else {
          mediaExists("advisor", pathRelative)
        }
        break;
      case "thumbnail":
        mediaExists("file", pathRelative)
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
    // returning of the result
    if ("format" in options.hash) {
      switch (options.hash.format) {
        case "url":
          return options.data.root.site.url.root.url + mediaPathRelative;
        case "base64":
          return "data:image/webp;base64, " + fs.readFileSync(file.utility.makePathAbsolute(pathRequest, "media"), {
            encoding: "base64"
          })
      }
    }
    // if no explicite format was provided, return the path string
    return mediaPathRelative;
    
    /**
     * shared function to check if a file is indexed in the database and therefore exists
     * @param {String} resource a string representing the media resource, e.g. "article" or "page"
     * @param {String} pathRelative an optional string for media of type "custom" that allows subpaths
     * @returns 
     */
    function mediaExists(resource, pathRelative) {
      try {
        let fileName; 
        const fileExtension = "format" in options.hash ? "." + options.hash.format : ".webp";
        switch (type) {
          case "custom":
            fileName = "size" in options.hash ? `${options.hash.name}_${options.hash.size}` : options.hash.name;
            pathRequest = file.utility.createMediaPathRelative(resource, uuid, type) + pathRelative;
            break;
          default:
            fileName = "size" in options.hash ? `${type}_${options.hash.size}` : type;
            pathRequest = file.utility.createMediaPathRelative(resource, uuid, type);
            break;
        }
        // WIP
        options.hash.validation = "false"
        // since it adds up to 500 ms processing time, only use validation via cache if requested explicitly
        if ("validation" in options.hash && options.hash.validation == "false") {
          mediaPathRelative = `/media${pathRequest}/${fileName}${fileExtension}` 
        } else {
          const cacheCoreFile = cacheCore.get("file");
          if (cacheCoreFile === undefined) {
            throw "no files cached yet"
          }
          if (cacheCoreFile === null) {
            throw "no files indexed yet"
          }
          // search in the core file cache for a matching item
          const cacheCoreFileIndex = cacheCoreFile.findIndex(function(cacheFileItem) {
            return cacheFileItem.path == pathRequest && cacheFileItem.name == fileName && cacheFileItem.extension == fileExtension
          });
          const cacheCoreFileMatch = cacheCoreFileIndex !== -1 ? cacheCoreFile[cacheCoreFileIndex] : null;
          // if there is a match, it can only be one due to the combination of path, name and extension
          if (cacheCoreFileMatch !== null) {
            mediaPathRelative = `/media${cacheCoreFileMatch.path}/${cacheCoreFileMatch.name}${cacheCoreFileMatch.extension}`
          } else {
            throw "media not found"
          }         
        }
        return true
      } catch(error) {
        console.log("MEDIA HELPER ERROR at mediaExists", error)
        return false
      }
    }
  } catch(error) {
    return false
  }
}
