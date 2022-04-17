// --------------------------------------------------
// creates an html element with an avatar of a given user name
// usage:
//  {{{avatar [first string] [second string]}}}
// --------------------------------------------------
const database = require("../database");
const file = require("../file");
const shared = require("../shared");
const svg = require("./svg.js");
const fs = require("fs");

module.exports = function(options) {
  if (typeof options == "object") {
    switch (options.hash.type) {
      case "file":
        if ("uuid" in options.hash) {
          let fileUuid = options.hash.uuid;
          let relativePath = file.utility.createMediaPathRelative("file", fileUuid, "thumbnail") + "/thumbnail.png";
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
