import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/setup", {
        layout: "setup"
    });
});

export default router;
