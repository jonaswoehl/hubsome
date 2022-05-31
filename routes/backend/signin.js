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
  // get the business that runs the plattform and write it to the session for displaying purpose
  let coreBusinessUuid = await database.setting.core.brand.getBusiness();
  res.render("backend/signin", {
    layout: "site",
    setting: {
      core: {
        brand: {
          business: await database.business.data.get(coreBusinessUuid)
        },
        link: {
          root: await database.setting.core.link.getRoot()
        }
      }
    }
  });
})

module.exports = app;
