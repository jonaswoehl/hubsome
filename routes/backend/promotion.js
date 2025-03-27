import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/promotion/index", {});
});

router.get("/edit", function (req, res, next) {
    res.render("site/promotion/edit", {});
});

export default router;
