import express from "express";
const router = express.Router();

import * as core from "../../scripts/core/index.js";

router.get("/", async function (req, res) {
    const robotsString = [];
    const setting = core.cache.core.get("setting");
    for (const item of setting.core.seo.robots.rules) {
        robotsString.push(`User-agent: ${item.user_agent}`);
        if (item.allow) {
            for (const itemAllow of item.allow) {
                robotsString.push(`Allow: ${itemAllow}`);
            }
        }
        if (item.disallow) {
            for (const itemDisallow of item.disallow) {
                robotsString.push(`Disallow: ${itemDisallow}`);
            }
        }
    }
    robotsString.push(`Sitemap: ${setting.core.link.root.url}/sitemap.xml`);
    res.set("Content-Type", "text/plain");
    res.send(robotsString.join("\n"));
});

export default router;
