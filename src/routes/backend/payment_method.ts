import express from "express";
const router = express.Router();
import { typeValid } from "../../scripts/database/payment_method/shared.js";

router.get("/", function (req, res) {
    res.render("site/payment_method/index", {
        type_valid: typeValid
    });
});

router.get("/edit", function (req, res) {
    res.render("site/payment_method/edit", {
        type_valid: typeValid
    });
});

export default router;
