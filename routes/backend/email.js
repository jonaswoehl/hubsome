import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/email/index", {})
});

router.get("/edit", function (req, res) {
    res.render("site/email/edit", {})
});

export default router;
