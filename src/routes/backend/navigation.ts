import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/navigation/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/navigation/edit", {});
});

export default router;
