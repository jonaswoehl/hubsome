const express = require("express");
var app = express.Router();
const path = require("path");
// --------------------------------------------------
// custom modules
// --------------------------------------------------
const database = require("../../scripts/database");
const file = require("../../scripts/file");
const shared = require("../../scripts/shared");

app.get("/", async function(req, res) {
  // // TEMP: re-index the file system
  // await file.system.indexFiles();
  let fileAll = await database.file.all.get();
  // default path if none was provided as url query
  let pathName;
  if (req.query.path) {
    // get the path from the url query
    pathName = req.query.path
  } else {
    pathName = "/"
  }
  let pathLevelData = await database.file.data.getPathLevel(pathName);
  // get all items of the requested path
  let pathData = await database.file.all.getByPath(pathName);
  let advisorData = await database.advisor.all.get();
  let membershipData = await database.membership.all.get();
  let userData = await database.user.all.get();
  let tagData = await database.tag.all.get();
  res.render("backend/file/index", {
    title: [{
      name: "Datei",
      link: "/backend/file"
    }, {
      name: "Übersicht",
      link: "/backend/file"
    }],
    advisor: advisorData,
    file: {
      path: {
        data: pathData,
        name: pathName,
        request: pathName,
        level: pathLevelData
      },
      view: {

      }
    },
    membership: membershipData,
    tag: tagData,
    user: userData
  })
})


module.exports = app;
