import type { HTTPRequest, HTTPResponse, Setting } from "@types";

import express from "express";
const router = express.Router();

import core from "@src/scripts/core/index.js";

router.get("/", function (req: HTTPRequest, res: HTTPResponse) {
    // signed in already - e.g. the page reloads after a signin with the password
    if (req.session.user && req.session.signin?.backend) {
        const setting = core.cache.core.get<Setting>("setting");
        return res.redirect(`/${setting.core.link.backend.namespace}`);
    }
    res.render("site/signin", {
        layout: "signin"
    });
});

export default router;
