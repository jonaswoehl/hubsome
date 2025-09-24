import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/user/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/user/edit", {});
});

export default router;
