import type { HTTPRequest, HTTPResponse, Setting } from "@types";

import express from "express";
const router = express.Router();

import core from "@src/scripts/core/index.js";
import { isPrivateActive } from "@src/scripts/session/private.js";

router.get(
    "/",
    async function (req: HTTPRequest, res: HTTPResponse): Promise<void> {
        // private mode asks every crawler to stay away - the rules set in the backend stay as they are and are back once it
        // is switched off. the same for everyone, as a crawler enters no password
        if (isPrivateActive()) {
            res.set("Content-Type", "text/plain");
            res.set("Cache-Control", "no-store");
            res.status(200).send("User-agent: *\nDisallow: /");
            return;
        }
        const robotsString = [];
        const setting = core.cache.core.get<Setting>("setting");
        // a value is written on one line - whatever was stored before it was checked (see the listener
        // setting/core/update-seo) can not add directives of its own
        const line = (value: string) => value.replace(/[\r\n]+/g, " ").trim();
        for (const item of setting.core.seo.robots.rules) {
            const userAgent = line(item.user_agent ?? "");
            if (!userAgent) {
                continue;
            }
            // a blank line before every group but the first, as robots.txt separates them (RFC 9309)
            if (robotsString.length > 0) {
                robotsString.push("");
            }
            robotsString.push(`User-agent: ${userAgent}`);
            for (const itemAllow of item.allow ?? []) {
                robotsString.push(`Allow: ${line(itemAllow)}`);
            }
            for (const itemDisallow of item.disallow ?? []) {
                robotsString.push(`Disallow: ${line(itemDisallow)}`);
            }
        }
        if (robotsString.length > 0) {
            robotsString.push("");
        }
        robotsString.push(`Sitemap: ${setting.core.link.root.url}/sitemap.xml`);
        res.set("Content-Type", "text/plain");
        res.status(200).send(robotsString.join("\n"));
    }
);

export default router;
