import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/project/index", {})
})

router.get("/edit", function (req, res) {
    res.render("site/project/edit", {})
})

export default router;
