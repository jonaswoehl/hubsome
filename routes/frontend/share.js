const express = require("express");
var app = express.Router();
const fs = require("fs");
const path = require("path");
const expressHandlebars = require("express-handlebars");
// --------------------------------------------------
// custom modules
// --------------------------------------------------
const config = require("../../config.js");
const file = require("../../scripts/file");
const database = require("../../scripts/database");
const shared = require("../../scripts/shared");
let themeDirectory = path.join(config.app.root, config.app.theme.path, config.app.theme.directory, "partner.elaskon.de-theme");
let themeViewsDirectory = path.join(themeDirectory, "views");
let themeLayoutsDirectory = path.join(themeViewsDirectory, "layouts");
/*
handling of requests via https://partner.elaskon.de/dashboard
*/
app.get("/:token", async function(req, res) {
  // request data
  let token = req.params.token;
  let pathRequest = req.query.path;
  // data from database
  let tokenData = await database.token.data.getByToken(token);
  let shareData = await database.share.data.get(tokenData.resource_uuid);
  let resourceData = await database.file.data.get(shareData.resource_uuid);
  let resourceDataPathTree;
  if (pathRequest) {
    shared.debug("request path", path.join(resourceData.path, resourceData.name) + pathRequest)
    let fileName = pathRequest.split("/").pop();
    shared.debug("file name", fileName)
    let filePathRequest = path.join(resourceData.path, resourceData.name, pathRequest.replace(new RegExp("/" + fileName + "$", "g"), ""));
    shared.debug("file path request", filePathRequest)
    let fileRequestData = await database.file.data.getByNameAndPath(fileName, filePathRequest)
    shared.debug("fileRequestData", fileRequestData)
    resourceDataPathTree = await database.file.all.getRecurring(fileRequestData.uuid)
  } else {
    resourceDataPathTree = await database.file.all.getRecurring(shareData.resource_uuid);
  }

  let context = {
    share: shareData,
    helpers: {
      file: function(options) {
        let data;
        if (options.data) {
          data = expressHandlebars.create().handlebars.createFrame(options.data);
        }
        data.root = resourceData;
        data.request = {
          path: pathRequest
        }
        return options.fn(resourceDataPathTree, {
          data: data
        })
      }
    }
  }
  if (fs.existsSync(path.join(themeViewsDirectory, "share.hbs")) == true) {
    res.render("share", context)
  } else {
    // render the dashboard
    res.render("default", context);
  }
})

module.exports = app;
