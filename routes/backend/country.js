import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/country/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/country/edit", {});
});

export default router;
