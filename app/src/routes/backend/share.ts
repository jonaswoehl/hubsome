import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/share/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/share/edit", {});
});

export default router;
