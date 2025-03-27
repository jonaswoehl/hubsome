import express from "express";
const router = express.Router();

import { templateValid } from "../../scripts/database/resource/shared.js";

router.get("/", function (req, res) {
    res.render("site/resource/index", {
        template_valid: templateValid
    });
});

router.get("/edit", function (req, res) {
    res.render("site/resource/edit", {
        template_valid: templateValid
    });
});

export default router;
