import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/business/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/business/edit", {});
});

export default router;
