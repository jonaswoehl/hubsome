import express from "express";
const router = express.Router();

import { getThemeSettingView } from "@src/scripts/view/setting.js";

router.get("/", function (req, res) {
    res.render("site/setting/index", {});
});

router.get("/core", function (req, res) {
    res.render("site/setting/core", {});
});

router.get("/theme", async function (req, res) {
    res.render("site/setting/theme", await getThemeSettingView());
});

router.get("/email/template", function (req, res) {
    res.render("site/email/template", {});
});

router.get("/system", function (req, res) {
    res.render("site/setting/system", {});
});

export default router;
