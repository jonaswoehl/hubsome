const express = require("express");
var app = express.Router();

// --------------------------------------------------
// custom modules
// --------------------------------------------------
const database = require("../../scripts/database");
const shared = require("../../scripts/shared");

// --------------------------------------------------
// handling of requests via https://partner.elaskon.de/backend/dashboard
// --------------------------------------------------
app.get("/", async function(req, res) {
  let historyFileUpload = await database.history.all.getByResource("file", "upload", "day");
  let historyMemberCreate = await database.history.all.getByResource("member", "create", "day");
  let historyUserSignin = await database.history.all.getByResource("user", "signin", "day");
  let historyShare = await database.history.all.getByResource("share", "create", "day");
  res.render("backend/dashboard", {
    title: [{
      name: "Dashboard",
      link: "/backend/dashboard"
    }],
    layout: "backend",
    history: {
      file: {
        upload: historyFileUpload
      },
      member: {
        create: historyMemberCreate
      },
      share: historyShare,
      user: {
        signin: historyUserSignin
      }
    }
  });
})

module.exports = app;
