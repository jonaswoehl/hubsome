// --------------------------------------------------
// built in modules
// --------------------------------------------------
const express = require("express");
var app = express.Router();
const path = require("path");
// --------------------------------------------------
// custom modules
// --------------------------------------------------
const config = require(path.join(process.cwd(), "config.js"));
const database = require("../../scripts/database");
const shared = require("../../scripts/shared");

app.get("/", async function(req, res) {
  let fileBackup = await database.file.all.getByKind("backup");
  res.render("backend/backup/index", {
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: "Datensicherung",
      link: "/backend/backup"
    }],
    file: {
      data: fileBackup
    }
  })
})

module.exports = app;
