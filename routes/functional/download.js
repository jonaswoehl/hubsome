// --------------------------------------------------
// required dependencies
// --------------------------------------------------
// built in modules
const express = require("express");
var app = express.Router();
const path = require("path");
// custom modules
const database = require("../../scripts/database");
const shared = require("../../scripts/shared");
const config = require("../../config.js");
const file = require("../../scripts/file");


app.get("/:uuid", async function(req, res) {
  let uuid = req.params.uuid;
  try {
    // get the data for the requested file from the database
    let fileData = await database.file.data.get(uuid);
    // evaluate wether a file was found for the uuid
    if ("uuid" in fileData) {
      let pathAbsolute;
      switch (fileData.kind) {
        case "file":
          switch (fileData.type) {
            // requested file is of type "file"
            case "file":
              pathAbsolute = file.utility.makePathAbsolute(path.join(fileData.path, fileData.name + fileData.extension), "file");
              break;
            // requested file is of type "directory"
            // creates an archive
            case "directory":
              pathAbsolute = file.utility.makePathAbsolute(path.join(fileData.path, fileData.name + fileData.extension), "backup");
              break;
          }
          break;
        case "backup":
          pathAbsolute = file.utility.makePathAbsolute(path.join(fileData.path, fileData.name + fileData.extension), "backup");
          break;
      }
      res.download(pathAbsolute);
    } else {
      throw new shared.error.Create(404)
    }
  } catch(error) {
    res.redirect("/error")
  }
})

module.exports = app;
