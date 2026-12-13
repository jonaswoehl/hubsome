import express from "express";

import type { HTTPRequest, HTTPResponse, Setting, Theme } from "@src/types/index.js";

import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import { getApiInfo } from "@src/scripts/theme/active.js";
import { isTelemetryEnabled } from "@src/scripts/core/telemetry.js";
import { apiVersionCurrent, apiVersionSupported } from "@src/scripts/api/version.js";
import { getExecutionTime, sendJson } from "@src/routes/api/shared.js";

const router = express.Router();

/**
 * returns what a client needs to know about an instance before it signs in - which hubsome and which version of the
 * api it runs, its name, languages, the ways to sign in and whether members may sign up, and the theme with the
 * parts its extensions add
 */
router.get("/", async (req: HTTPRequest, res: HTTPResponse): Promise<HTTPResponse> => {
    const start = performance.now();
    const setting = core.cache.core.get<Setting>("setting");
    const theme = core.cache.theme.get("data") as Theme | undefined;
    const signup = setting.core.access?.frontend?.member?.signup?.mode;
    return sendJson(res, 200, {
        status: "success",
        time: getExecutionTime(start),
        data: {
            hubsome: { 
                version: config.app.version, 
                api_version: res.locals.api_version ?? apiVersionCurrent,
                api_version_supported: apiVersionSupported,
                telemetry: isTelemetryEnabled()
            },
            name: setting.core.link.root.name,
            locales: locale.request.getSupported(),
            locale_default: locale.request.getDefault(),
            signin: { 
                passkey: true, 
                link: true,
                code: true
            },
            signup: typeof signup === "string" && signup !== "disabled",
            theme: theme ? { 
                name: theme.name, 
                version: theme.version 
            } : null,
            extension: await getApiInfo()
        }
    });
});

export default router;
