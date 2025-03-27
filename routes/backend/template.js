import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/template/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/template/edit", {});
});

export default router;
