import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/payment/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/payment/edit", {});
});

export default router;
