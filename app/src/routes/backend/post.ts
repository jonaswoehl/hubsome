import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/post/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/post/edit", {});
});

export default router;
