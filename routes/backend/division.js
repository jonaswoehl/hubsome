import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/division/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/division/edit", {});
});

export default router;
