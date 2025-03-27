import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/advisor/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/advisor/edit", {});
});

export default router;
