import express from "express";
const router = express.Router();

import core from "@src/scripts/core/index.js";
import type { Setting } from "@src/types/index.js";

router.get("/", function (req, res) {
    const setting = core.cache.core.get<Setting>("setting");
    if (setting.core.status.setup.complete) {
        return res.redirect(`/${setting.core.link.backend.namespace}`);
    }
    res.render("site/setup", {
        layout: "setup"
    });
});

export default router;
