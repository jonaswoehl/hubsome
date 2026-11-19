import type {
    Environment,
    HTTPRequest,
    HTTPResponse,
    Setting
} from "@types";

import express, { type NextFunction } from "express";
const router = express.Router();
import path from "path";
import bodyParser from "body-parser";

import * as config from "@src/config.js";

import shared from "@src/scripts/shared/index.js";
import core from "@src/scripts/core/index.js";
import theme from "@src/scripts/theme/index.js";
import hook from "@src/scripts/hook/index.js";
import { Status } from "@src/scripts/shared/status.js";
import { getPathLocal } from "@src/scripts/shared/redirect.js";
import { limitRequest, limitVerify } from "@src/routes/functional/shared.js";

/**
 * resolves the view a status is rendered into, for the frontend through the theme and for the
 * backend through the built in views
 */
function getViewPath(target: "frontend" | "backend", code: number): { directory: string; name: string } {
    const themeActive = core.cache.theme.get("data");
    if (!themeActive) {
        throw "can not get active theme";
    }
    return target === "backend"
        ? { directory: config.app.view.path_absolute, name: "status.hbs" }
        : {
            directory: path.join(config.app.theme.path_absolute, themeActive.file.name, "views"),
            name: `${theme.active.getStatusRenderingView(code)}.hbs`
        };
}

async function renderStatus(
    req: HTTPRequest,
    res: HTTPResponse,
    target: "frontend" | "backend",
    status: Status,
    context?: Record<string, any>
): Promise<HTTPResponse> {
    const view = getViewPath(target, status.code);
    const cache = core.cache.session.get(req.sessionID, target, true);
    const html = await core.engine[target].renderViewFromFile(
        path.join(view.directory, view.name),
        { ...cache, status, route: "password-reset", ...context }
    );
    return res.status(status.code).send(html);
}

/**
 * requests a password reset link.
 * usage in html forms:
 * member: <form action="/password-reset" method="post"></form>
 * user: <form action="/password-reset?target=backend" method="post"></form>
 */
router.post(
    "/",
    limitRequest,
    bodyParser.urlencoded({ extended: true, limit: config.app.body_limit_signin }),
    async function (
        req: HTTPRequest<{}, {}, { email: string }, { target?: Exclude<Environment, "api">; path?: string }>,
        res: HTTPResponse,
        next: NextFunction
    ) {
        const target: "frontend" | "backend" = req.query.target === "backend" ? "backend" : "frontend";
        try {
            await hook["password/reset/request"](
                req.sessionID,
                target,
                req.body.email,
                req.query.path ? { path: req.query.path } : undefined
            );
            return await renderStatus(req, res, target, new shared.status.Status(200), {
                password_reset: {
                    requested: true,
                    email: req.body.email
                }
            });
        } catch (error) {
            // the hook itself never rejects, so anything arriving here is a rendering fault
            return next(error);
        }
    }
);

/**
 * redeems the token and sets the new password.
 * usage in html forms:
 * <form action="/password-reset/execute" method="post"> with a hidden token and a password input
 */
router.post(
    "/execute",
    limitVerify,
    bodyParser.urlencoded({ extended: true, limit: config.app.body_limit_signin }),
    async function (
        req: HTTPRequest<{}, {}, { token: string; password: string }, { target?: Exclude<Environment, "api">; redirect?: string }>,
        res: HTTPResponse,
        next: NextFunction
    ) {
        const target: "frontend" | "backend" = req.query.target === "backend" ? "backend" : "frontend";
        try {
            const { resource } = await hook["password/reset/execute"](
                req.body.token,
                req.body.password
            );
            // the reset deliberately does not start a session - it sends the account to the signin,
            // where the new password is used once to prove it arrived where it was meant to
            const setting = core.cache.core.get<Setting>("setting");
            // a path within the instance only - the address of the form must never lead elsewhere
            const redirect = getPathLocal(req.query.redirect)
                ?? (resource === "user" ? `/${setting.core.link.backend.namespace}` : "/signin");
            return res.redirect(redirect);
        } catch (error) {
            const status = error instanceof Status
                ? error
                : new shared.status.Status(403, typeof error === "string" ? error : "invalid request");
            try {
                return await renderStatus(req, res, target, status);
            } catch (renderError) {
                return next(renderError);
            }
        }
    }
);

/**
 * the route only guards the token and then hands over: a valid one falls through to the frontend,
 * where the theme renders its own `password-reset` page and reads the token from the query. without
 * a token it falls through as well, so the same page can carry the "request a link" form
 */
router.get("/", async (
    req: HTTPRequest<{}, {}, {}, { token?: string }>,
    res: HTTPResponse,
    next: NextFunction
) => {
    if (!req.query.token) {
        return next();
    }
    try {
        await hook["password/reset/verify"](req.query.token);
        return next();
    } catch (error) {
        const status = error instanceof Status
            ? error
            : new shared.status.Status(403, typeof error === "string" ? error : "invalid token");
        try {
            return await renderStatus(req, res, "frontend", status);
        } catch (renderError) {
            return next(renderError);
        }
    }
});

export default router;
