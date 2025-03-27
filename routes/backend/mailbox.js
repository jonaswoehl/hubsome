import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("site/mailbox/index", {});
});

router.get("/edit", function (req, res) {
    res.render("site/mailbox/edit", {});
});

export default router;
