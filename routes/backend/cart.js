import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/cart/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/cart/edit", {});
});

export default router;
