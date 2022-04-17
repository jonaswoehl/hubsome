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
  let historyAll = await database.history.all.get();
  res.render("backend/dashboard", {
    title: [{
      name: "Dashboard",
      link: "/backend/dashboard"
    }],
    layout: "backend",
    history: historyAll
  });
})

module.exports = app;
