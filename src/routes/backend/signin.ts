import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/signin", {
        layout: "signin"
    });
});

export default router;
