/*
Writes a JSON file
Files is placed inside the debug directory under /content/debug
Usage:
  const debug = require("./shared").debug;
  debug("test", content);
*/
const fs = require("fs");
const path = require("path");

module.exports = function(filename, content) {
  fs.writeFileSync("debug/" + filename + ".json", JSON.stringify(content, null, "\t"))
}
