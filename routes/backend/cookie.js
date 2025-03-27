import express from "express";
const router = express.Router();

import { typeValid } from "../../scripts/database/cookie/shared.js";

router.get("/", function (req, res) {
    res.render("site/cookie/index", {
        type: typeValid
    });
});

router.get("/edit", function (req, res) {
    res.render("site/cookie/edit", {
        type: typeValid
    });
});

export default router;
