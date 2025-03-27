import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/script/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/script/edit", {});
});

export default router;
