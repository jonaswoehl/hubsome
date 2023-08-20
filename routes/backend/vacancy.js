import express from "express";
const router = express.Router();

router.get("/", function (req, res, next) {
    res.render("site/vacancy/index", {})
});

router.get("/edit", function (req, res, next) {
    res.render("site/vacancy/edit", {})
});


export default router;