import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/policy/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/policy/edit", {});
});

export default router;
