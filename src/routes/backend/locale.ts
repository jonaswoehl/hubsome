import express from "express";
const router = express.Router();
import { getByResource } from "@src/scripts/database/locale/all.js";
const database = {
    locale: {
        all: {
            getByResource
        }
    }
};

router.get("/", function (req, res) {
    res.render("site/locale/index", {});
});

router.get("/edit", async function (req, res) {
    res.render("site/locale/edit", {});
});

export default router;
