import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/inquiry/index", {})
});

router.get("/edit", function (req, res) {
    res.render("site/inquiry/edit", {})
});

export default router;