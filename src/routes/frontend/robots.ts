import type { HTTPRequest, HTTPResponse, Setting } from "@types";

import express from "express";
const router = express.Router();

import core from "@src/scripts/core/index.js";

router.get(
    "/",
    async function (req: HTTPRequest, res: HTTPResponse): Promise<void> {
        const robotsString = [];
        const setting = core.cache.core.get<Setting>("setting");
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
        res.status(200).send(robotsString.join("\n"));
    }
);

export default router;
