import type {
    Setting,
    HTTPRequest,
    HTTPResponse,
    Environment,
    BrowserEnvironment,
    SessionIssuer
} from "@types";

import express, { type NextFunction } from "express";
const router = express.Router();
import path from "path";
import bodyParser from "body-parser";

import * as config from "@src/config.js";

import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
import core from "@src/scripts/core/index.js";
import session from "@src/scripts/session/index.js";
import theme from "@src/scripts/theme/index.js";
import hook from "@src/scripts/hook/index.js";
import { Status } from "@src/scripts/shared/status.js";

/**
 * Usage: 
 * frontend: `<form action="/signin" method="post"></form>`
 * backend: `<form action="/signin/backend" method="post"></form>`
 */
router.post(
    "{/:target}",
    bodyParser.urlencoded({ extended: true }),
    async (
        req: HTTPRequest<{ target?: Exclude<Environment, "api"> }, {}, { email: string }, { redirect?: string }>, 
        res: HTTPResponse, 
        next: NextFunction
    ) => {
        const themeActive = core.cache.theme.get("data");
        if (!themeActive) {
            throw "can not get active theme";
        }
        const target: "frontend" | "backend" = req.params.target ?? "frontend";
        const viewDirectory =
            target === "backend"
                ? config.app.view.path_absolute
                : path.join(config.app.theme.path_absolute, themeActive.file.name, "views");
        const viewName = target === "frontend" ? theme.active.getStatusRenderingView(200) : "status";
        try {
            const { issuer, resource } = await hook["session/signin/request"](
                req.sessionID,
                target,
                req.body.email,
                req.query.redirect
            );
            const context = {
                status: new shared.status.Status(200),
                route: "signin",
                signin: {
                    resource: resource,
                    issuer: issuer
                }
            };
            // choose the right rendering engine depending on the source of the signin request
            const cache = core.cache.session.get(req.sessionID, target, true);
            const html = await core.engine[target].renderViewFromFile(
                path.join(viewDirectory, `${viewName}.hbs`),
                { ...cache, ...context }
            );
            return res.status(200).send(html);
        } catch (error) {
            console.log(error)
            const html = await core.engine[target].renderViewFromFile(
                path.join(viewDirectory, `${viewName}.hbs`),
                {
                    status: error,
                    error
                }
            );
            return res.status(403).send(html);
        }
    }
);

/**
 * signin via magic link
 * usage:
 * https://[domain]/signin?token=token
 *
 * without a token it is no signin but a visit of the signin page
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
        const setting = core.cache.core.get<Setting>("setting");
        const { issuer, resource, token } = await hook["session/signin/verify"](
            req.sessionID,
            req.query.token
        );
        const target = resource === "user" ? "backend" : "frontend";
        if (target === "frontend" && "guest" in req.session) {
            const guestData = await database.guest.data.getBySessionId(req.sessionID);
            if (!guestData) {
                throw `can not find guest for session id ${req.sessionID}`
            }
            await hook["guest/delete"](guestData.uuid);
            delete req.session.guest;
        }
        await session.registry.registerIssuer(
            req.session,
            resource as SessionIssuer,
            issuer.uuid,
            target
        );
        // redirect to appropriate landingpage
        switch (resource) {
            case "user":
                return res.redirect(`/${setting.core.link.backend.namespace}`);
            default:
                return res.redirect(token.config?.redirect ?? "/");
        }
    } catch (error) {
        console.trace(error)
        const status = error instanceof Status
            ? error
            : new shared.status.Status(403, typeof error === "string" ? error : null);
        return res.status(status.code).render(theme.active.getStatusRenderingView(status.code), {
            status
        });
    }
});

/**
 * the response for a failed passkey request, the client shows the message to the issuer
 */
function sendWebauthnError(res: HTTPResponse, error: unknown) {
    const status =
        error instanceof Status
            ? error
            : new shared.status.Status(
                  403,
                  typeof error === "string" ? error : "invalid request"
              );
    return res.status(status.code).json({ message: status.message });
}

/**
 * only redirects within this instance, so the signin can not be abused to send someone elsewhere
 */
function getRedirectLocal(redirect: unknown): string | null {
    if (typeof redirect !== "string" || !redirect.startsWith("/") || redirect.startsWith("//")) {
        return null;
    }
    return redirect;
}

/**
 * generates the WebAuthn authentication options (challenge) for the signin via passkey
 * usage:
 * frontend: `fetch("/signin/webauthn/options", { method: "POST" })`
 * backend: `fetch("/signin/webauthn/options/backend", { method: "POST" })`
 */
router.post(
    "/webauthn/options{/:target}",
    bodyParser.json(),
    async (
        req: HTTPRequest<{ target?: BrowserEnvironment }, {}, {}>, 
        res: HTTPResponse, 
        next: NextFunction
    ) => {
        try {
            const target = req.params.target ?? "frontend";
            if (target !== "frontend" && target !== "backend") {
                throw new shared.status.Status(400, `invalid target ${target}`);
            }
            const options = await hook["session/signin/webauthn/options"](target);
            return res.status(200).json(options);
        } catch (error) {
            return sendWebauthnError(res, error);
        }
    }
);

/**
 * verifies the WebAuthn assertion for the signin via passkey and registers the session  
 * the target is taken from the challenge, see `/webauthn/options/:target?`
 */
router.post(
    "/webauthn/verify",
    bodyParser.json(),
    async (
        req: HTTPRequest<{}, {}, { challenge: string; credential: any; redirect?: string }>,
        res: HTTPResponse,
        next: NextFunction
    ) => {
        try {
            const setting = core.cache.core.get<Setting>("setting");
            const { issuer, resource, target } = await hook["session/signin/webauthn/verify"](req.sessionID, req.body.challenge, req.body.credential);
            if (target === "frontend" && "guest" in req.session) {
                const guestData = await database.guest.data.getBySessionId(req.sessionID);
                if (!guestData) {
                    throw `can not find guest for session id ${req.sessionID}`
                }
                await hook["guest/delete"](guestData.uuid);
                delete req.session.guest;
            }
            await session.registry.registerIssuer(
                req.session,
                resource as SessionIssuer,
                issuer.uuid,
                target
            );
            return res.status(200).json({
                redirect: target === "backend"
                    ? `/${setting.core.link.backend.namespace}`
                    : getRedirectLocal(req.body.redirect) ?? "/"
            });
        } catch (error) {
            return sendWebauthnError(res, error);
        }
    }
);

export default router;
