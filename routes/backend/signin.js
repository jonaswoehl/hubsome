import express from "express";
const router = express.Router();

// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";
import * as shared from "../../scripts/shared/index.js";

router.get("/", function(req, res) {
  res.render("site/signin", {});
})

export default router;
