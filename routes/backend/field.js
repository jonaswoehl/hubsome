import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/field/index", {})
});

router.get("/edit", function (req, res) {
    res.render("site/field/edit", {})
});

export default router;
