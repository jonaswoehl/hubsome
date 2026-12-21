import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/currency/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/currency/edit", {});
});

export default router;
