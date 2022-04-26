// --------------------------------------------------
// node modules
// --------------------------------------------------
const AdmZip = require("adm-zip");
const path = require("path");
const fs = require("fs");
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
    // validating the theme contents
    try {
      // ----------
      // config.json
      // ----------
      // check if config.json is present
      if (zipEntries.some(hasConfigJson) == false) {
        throw "theme is missing config.json";
      }
      function hasConfigJson(item, index) {
        return item.name == "config.json"
      }
      // ----------
      // views directory
      // ----------
      // check if views directory exists
      if (zipEntries.some(hasViewsDirectory) == false) {
        throw "no views directory found";
      }
      function hasViewsDirectory(item, index) {
        let regexViews = /^views\//g
        return item.isDirectory == true && regexViews.test(item.entryName) == true
      }
      // ----------
      // layouts directory
      // ----------
      // check if layouts directory exists
      if (zipEntries.some(hasLayoutsDirectory) == false) {
        throw "no layouts directory found";
      }
      function hasLayoutsDirectory(item, index) {
        let regexLayouts = /^views\/layouts\//g;
        return item.isDirectory == true && regexLayouts.test(item.entryName) == true
      }
      // resolve when all tests were passed successfully
      resolve();
    } catch(error) {
      reject(error)
    }
  })
}

module.exports = {
  validate: validate
}
