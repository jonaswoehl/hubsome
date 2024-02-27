import express from "express";
const router = express.Router();

import * as core from "../../scripts/core/index.js";

router.get("/", async function (req, res) {
    const robotsString = [];
    robotsString.push("User-agent: *");
    robotsString.push("Disallow: /");
    const setting = core.cache.core.get("setting");
    robotsString.push(`Sitemap: ${setting.core.link.root.url}/sitemap.xml`);
    res.set("Content-Type", "text/plain");
    res.send(robotsString.join("\n"));
})

export default router;