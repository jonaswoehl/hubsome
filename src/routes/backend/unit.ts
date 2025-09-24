import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/unit/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/unit/edit", {});
});

export default router;
