import type { Request, Response } from "express";
import type { Setting } from "@types";

import path from "path";

import core from "@src/scripts/core/index.js";
import { cacheMedia } from "@src/scripts/core/cache/media.js";
import { createMediaName, createMediaUrlPath } from "@src/scripts/file/utility.js";
import { getAssetRoot } from "@src/scripts/shared/asset-version.js";

/**
 * the background of the content in the light mode (--color-content-background of shared.css, the secondary color with
 * 98% lightness) - shown while the installed app starts, before the page has its own background
 */
const colorBackground = "#F6F8FE";

/** the sizes of the favicon the manifest lists´ */
export const iconSize = [192, 512];

/**
 * the web app manifest - the name, the icons and the scope of the installed backend, all of them of this instance.
 * an icon is listed only if the favicon has it: one uploaded before these sizes existed has to be uploaded again
 */
export function manifest(req: Request, res: Response) {
    const setting = core.cache.core.get<Setting>("setting");
    const namespace = `/${setting.core.link.backend.namespace}/`;
    const name = setting.core.link.root.name || "Hubsome";
    const icons = [];
    for (const size of iconSize) {
        const urlIcon = createMediaUrlPath({
            path: "/core/favicon",
            name: createMediaName("favicon", size.toString()),
            extension: "png"
        });
        if (cacheMedia.has(urlIcon)) {
            icons.push({
                src: urlIcon,
                sizes: `${size}x${size}`,
                type: "image/png",
                purpose: "any"
            });
        }
    }
    res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
    // the name and the icons change with the settings - so it is asked for anew instead of kept
    res.setHeader("Cache-Control", "no-cache");
    res.send(JSON.stringify({
        id: namespace,
        name: `${name} - Backend`,
        short_name: name,
        start_url: namespace,
        scope: namespace,
        display: "standalone",
        background_color: colorBackground,
        theme_color: colorBackground,
        icons
    }));
}

/**
 * the service worker - answered below the namespace instead of the assets,
 * as a service worker controls only the pages below its own url. never kept by the browser, so a new version is found
 */
export function serviceWorker(req: Request, res: Response) {
    res.setHeader("Cache-Control", "no-cache");
    res.type("text/javascript");
    res.sendFile(path.join(getAssetRoot("backend"), "scripts", "service-worker.js"), function (error) {
        if (error && !res.headersSent) {
            res.sendStatus(404);
        }
    });
}

export default {
    manifest,
    serviceWorker
};
