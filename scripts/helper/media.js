// --------------------------------------------------
// to do
// --------------------------------------------------
const file = require("../file");
const shared = require("../shared");
const fs = require("fs");

module.exports = function(type, options) {
  switch (type) {
    case "cover":
      let mediaPathRelative = file.utility.createMediaPathRelative("post", this.uuid, type) + "/" + type + "_" + options.hash.size + ".png";
      if (fs.existsSync(file.utility.makePathAbsolute(mediaPathRelative, "media"))) {
        return "/media" + mediaPathRelative
      } else {
        return ""
      }
      break;
    default:
      break;
  }
}
