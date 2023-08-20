import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/locale/index", {})
});

router.get("/:language?/:resource?/:resource_uuid?/edit", function (req, res) {
    res.render("site/locale/edit", {})
});

export default router;
