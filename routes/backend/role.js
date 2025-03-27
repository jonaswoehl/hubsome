import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/role/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/role/edit", {});
});

export default router;
