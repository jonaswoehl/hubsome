import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/collection/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/collection/edit", {});
});

export default router;
