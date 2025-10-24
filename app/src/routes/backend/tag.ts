import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/tag/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/tag/edit", {});
});

export default router;
