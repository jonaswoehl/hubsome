import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/file/index", {});
});

export default router;
