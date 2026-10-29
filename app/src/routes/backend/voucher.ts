import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/voucher/index", {});
});

router.get("/edit", function (req, res, next) {
    res.render("site/voucher/edit", {});
});

export default router;
