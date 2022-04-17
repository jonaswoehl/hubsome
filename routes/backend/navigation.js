// --------------------------------------------------
// built in modules
// --------------------------------------------------
const express = require("express");
var app = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
const database = require("../../scripts/database");
const shared = require("../../scripts/shared");

app.get("/", async function(req, res) {
  let navigationFrontendAll = await database.navigation.all.getByResourceGroup("frontend");
  res.render("backend/navigation/index", {
    layout: "backend",
    title: [{
      name: "Navigation",
      link: "/backend/navigation"
    }, {
      name: "Übersicht",
      link: "/backend/navigation"
    }],
    navigation: {
      data: navigationFrontendAll
    }
  })
})

app.get("/edit", async function(req, res) {
  let uuid = req.query.uuid;
  let pageData = await database.page.all.get();
  let navigationData = await database.navigation.data.get(uuid);
  shared.debug("navigationData", navigationData)
  // render the site
  res.render("backend/navigation/edit", {
    layout: "backend",
    title: [{
      name: "Navigation",
      link: "/backend/navigation"
    }, {
      name: "Bearbeiten",
      link: "/backend/navigation"
    }],
    navigation: {
      data: navigationData
    },
    page: pageData
  })
})

module.exports = app;
