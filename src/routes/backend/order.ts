import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/order/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/order/edit", {});
});

export default router;
