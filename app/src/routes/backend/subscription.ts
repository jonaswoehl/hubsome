import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/subscription/index", {});
});

router.get("/edit", function (req, res, next) {
    res.render("site/subscription/edit", {});
});

export default router;
