import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/member/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/member/edit", {});
});

export default router;
