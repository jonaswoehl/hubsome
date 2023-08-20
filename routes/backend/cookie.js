import express from "express";
const router = express.Router();

router.get("/", function(req, res) {
    res.render("site/cookie/index", {})
});

router.get("/edit", function(req, res) {
    res.render("site/cookie/edit", {})
});

export default router;
