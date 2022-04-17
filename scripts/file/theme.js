// --------------------------------------------------
// node modules
// --------------------------------------------------
const AdmZip = require("adm-zip");
const path = require("path");
// --------------------------------------------------
// custom modules
// --------------------------------------------------
const shared = require("../shared");

function validate(buffer) {
  return new Promise(function(resolve, reject) {
    let zip;
    try {
      zip = new AdmZip(buffer);
    } catch(error) {
      reject("error initializing the zip object: " + error)
    }
    let zipEntries = zip.getEntries();
    shared.debug("zipEntries", zipEntries);
    function test(item, index) {
      return item.name == "config.json"
    }
    if (zipEntries.some(test)) {
      shared.debug("theme is valid", true)
      resolve()
    } else {
      reject("theme is missing config.json")
    }
  })
}

module.exports = {
  validate: validate
}
