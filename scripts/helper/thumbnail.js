// --------------------------------------------------
// creates an html element with an avatar of a given user name
// usage:
//  {{{avatar [first string] [second string]}}}
// --------------------------------------------------
import * as database from "../database/index.js";
import * as file from "../file/index.js";
import * as shared from "../shared/index.js";
import * as svg from "./svg.js";
import fs from "fs";

export default function(options) {
  if (typeof options == "object") {
    let fileName = "thumbnail";
    if ("size" in options.hash) {
      fileName += ("_" + options.hash.size)
    }
    switch (options.hash.type) {
      case "file":
        if ("uuid" in options.hash) {
          let fileUuid = options.hash.uuid;
          let relativePath = file.utility.createMediaPathRelative("file", fileUuid, "thumbnail") + "/" + fileName + ".png";
          if (fs.existsSync(file.utility.makePathAbsolute(relativePath, "media")) == true) {
            return "/media" + relativePath
          }
        } else {
          return "no uuid in hash";
        }
        break;
    }
  } else {
    return "master error";
  }
}
