import express from "express";
const router = express.Router();

// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";
import * as shared from "../../scripts/shared/index.js";

// --------------------------------------------------
// handling of requests via https://partner.elaskon.de/backend/dashboard
// --------------------------------------------------
shared.debug("before backend signin route", true)
router.get("/", async function(req, res) {
  shared.debug("inside backend signin route", true)
  // get the business that runs the plattform and write it to the session for displaying purpose
  let coreBusinessUuid = await database.setting.core.brand.getBusiness();
  res.render("backend/signin", {
    layout: "site"
  });
})

export default router;
