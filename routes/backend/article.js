import express from "express";
const router = express.Router();

import * as database from "../../scripts/database/index.js";

router.get("/", function (req, res) {
    res.render("site/article/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/article/edit", {});
});

export default router;
