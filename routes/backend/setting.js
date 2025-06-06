import express from "express";
const router = express.Router();
import os from "os";

import * as database from "../../scripts/database/index.js";
import * as theme from "../../scripts/theme/index.js";
import * as core from "../../scripts/core/index.js";

router.get("/", function (req, res) {
    res.render("site/setting/index", {});
});

router.get("/core", function (req, res) {
    res.render("site/setting/core", {});
});

router.get("/theme", async function (req, res) {
    const themeActiveData = await database.theme.data.getActive();
    themeActiveData.view = await theme.active.getView();
    themeActiveData.layout = await theme.active.getLayout();
    res.render("site/setting/theme", {
        theme_active: themeActiveData
    });
});

router.get("/email/template", function (req, res) {
    res.render("site/email/template", {});
});

router.get("/system", function (req, res) {
    res.render("site/setting/system", {});
});

export default router;
