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

function getConfig(buffer) {
  return new Promise(function(resolve, reject) {
    try {
      let zip;
      try {
        zip = new AdmZip(buffer);
      } catch(error) {
        throw "error initializing the zip object: " + error
      }
      let zipEntries = zip.getEntries();
      let configIndex = zipEntries.findIndex(function(item) {
        return item.entryName == "config.json" && item.name == "config.json"
      });
      if (configIndex == -1) {
        configIndex = zipEntries.findIndex(function(item) {
          return item.name == "config.json" && item.entryName == (zipEntries[0].entryName + "config.json")
        })
      }
      if (configIndex !== -1) {
        let config = JSON.parse(zipEntries[configIndex].getData().toString("utf8"));
        resolve(config)
      } else {
        throw "no config found"
      }
    } catch(error) {
      reject(error)
    }
  })
}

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
      if (zipEntries.some(function(item) {
        let regexViews = /views\//g
        return item.isDirectory == true && regexViews.test(item.entryName) == true
      }) == false) {
        throw "no views directory found";
      }
      // ----------
      // layouts directory
      // ----------
      // check if layouts directory exists
      if (zipEntries.some(function(item) {
        let regexLayouts = /views\/layouts\//g;
        return item.isDirectory == true && regexLayouts.test(item.entryName) == true
      }) == false) {
        throw "no layouts directory found";
      }
      // resolve when all tests were passed successfully
      resolve();
    } catch(error) {
      reject(error)
    }
  })
}

module.exports = {
  getConfig: getConfig,
  validate: validate
}
