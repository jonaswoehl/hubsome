import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/backup/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/backup/edit", {});
});

export default router;
