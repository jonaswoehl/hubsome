import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/tax_rate/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/tax_rate/edit", {});
});

export default router;
