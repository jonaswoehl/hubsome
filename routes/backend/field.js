import express from "express";
const router = express.Router();

import { resource, typeDefault } from "../../scripts/database/field/shared.js";

router.get("/", function (req, res) {
    res.render("site/field/index", {
        resource,
        type: typeDefault
    })
});

router.get("/edit", function (req, res) {
    res.render("site/field/edit", {
        resource,
        type: typeDefault
    })
});

export default router;
