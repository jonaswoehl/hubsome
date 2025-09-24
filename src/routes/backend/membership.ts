import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/membership/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/membership/edit", {});
});

export default router;
