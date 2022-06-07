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
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: "Navigation",
      link: "/backend/navigation"
    }],
    navigation: {
      data: navigationFrontendAll
    }
  })
})

app.get("/:uuid/edit", async function(req, res) {
  let uuid = req.params.uuid;
  let pageData = await database.page.all.get();
  let membershipData = await database.membership.all.get();
  let navigationData = await database.navigation.data.get(uuid);
  // render the site
  res.render("backend/navigation/edit", {
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: "Navigation",
      link: "/backend/navigation"
    }, {
      name: "Bearbeiten",
      link: "/backend/navigation"
    }],
    membership: membershipData,
    navigation: {
      data: navigationData
    },
    page: pageData
  })
})

module.exports = app;
