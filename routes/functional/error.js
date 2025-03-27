/*
built in modules
*/
import express from "express";
const router = express.Router();

router.get("/", function (req, res) {
    res.render("status", {
        errorMessage: req.query.message
    });
});

export default router;
