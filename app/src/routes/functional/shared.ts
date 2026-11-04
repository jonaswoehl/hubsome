import type { HTTPRequest, HTTPResponse } from "@types";

import path from "path";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";

import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import theme from "@src/scripts/theme/index.js";
import { Status } from "@src/scripts/shared/status.js";

/**
 * answers a functional route (signin, signup) with the status page of the theme - rendered by the frontend engine
 */
export async function renderStatusFrontend(req: HTTPRequest, res: HTTPResponse, status: Status, context?: Record<string, unknown>): Promise<HTTPResponse> {
    try {
        const themeActive = core.cache.theme.get("data");
        if (!themeActive) {
            throw "can not get active theme";
        }
        const view = path.join(config.app.theme.path_absolute, themeActive.file.name, "views", `${theme.active.getStatusRenderingView(status.code)}.hbs`);
        const html = await core.engine.frontend.renderViewFromFile(view, {
            ...(core.cache.session.get(req.sessionID, "frontend", true) ?? {}),
            status,
            error: status,
            ...context
        });
        return res.status(status.code).send(html);
    } catch (error) {
        console.trace(error);
        return res.status(status.code).type("text/plain").send(status.message ?? String(status.code));
    }
}

/**
 * the limits per address of the functional routes of the signin and the signup - on top of the limits per email
 * address and session in their hooks (scripts/shared/attempt-limit.ts)
 */

const windowMs = 15 * 60 * 1000;

/** a limit of requests per address and window - answered with a 429 in the json of the api */
function createLimit(limit: number) {
    return rateLimit({
        windowMs,
        limit,
        standardHeaders: "draft-7",
        legacyHeaders: false,
        keyGenerator: req => ipKeyGenerator(req.ip ?? ""),
        handler: (req, res) => {
            res.status(429).json({ 
                status: "error", 
                error: "too many requests - try again later", 
                message: "too many requests - try again later" 
            });
        }
    });
}

/** asking for a mail - a signin link, a signup link */
export const limitRequest = createLimit(20);
/** proving who one is - a code, a token exchange, a passkey */
export const limitVerify = createLimit(60);
