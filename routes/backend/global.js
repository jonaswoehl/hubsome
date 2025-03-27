import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/global/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/global/edit", {});
});

export default router;
