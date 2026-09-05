import type {
    Setting,
    HTTPRequest,
    HTTPResponse,
    Environment,
    SessionIssuer
} from "@types";

import express, { type NextFunction } from "express";
const router = express.Router();
import path from "path";
import bodyParser from "body-parser";

import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
import core from "@src/scripts/core/index.js";
import session from "@src/scripts/session/index.js";
import theme from "@src/scripts/theme/index.js";
import hook from "@src/scripts/hook/index.js";
import { Status } from "@src/scripts/shared/status.js";

/**
 * POST request
 * dynamic handling of sign in requests for frontend and backend.
 * usage in html forms:
 * member: <form action="/signin" method="post"></form>.
 * user: <form action="/signin/user" method="post"></form>
 */
router.post(
    "/",
    bodyParser.urlencoded({ extended: true }),
    async function (req: HTTPRequest<{}, {}, { email: string }, { target: Exclude<Environment, "api">, redirect?: string }>, res: HTTPResponse, next: NextFunction) {
        const themeActive = core.cache.theme.get("data");
        if (!themeActive) {
            throw "can not get active theme";
        }
        const target: "frontend" | "backend" = req.query.target ?? "frontend";
        const viewDirectory =
            target === "backend"
                ? "views"
                : `../../content/themes/${themeActive.file.name}/views`;
        let viewName = "status.hbs";
        if (target === "frontend") {
            viewName = `${theme.active.getStatusRenderingView(200)}.hbs`;
        }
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
                path.join(viewDirectory, viewName),
                { ...cache, ...context }
            );
            return res.status(200).send(html);
        } catch (error) {
            console.log(error)
            const html = await core.engine[target].renderViewFromFile(
                path.join(viewDirectory, viewName),
                {
                    status: error,
                    error
                }
            );
            return res.status(403).send(html);
        }
    }
);

/*

*/
/**
 * GET request
 * when the user or member got the signin link with the token
 * a sign in request should always be called with a token
 * Usage:
 * member: https://[domain]/signin/[token]
 * user: https://[domain]/signin/[token]
 */
router.get("/", async function (req: HTTPRequest<{}, {}, {}, { token: string }>, res) {
    try {
        if (!req.query.token) {
            throw "no token provided"
        }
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
        if (error instanceof Status) {
            console.log(theme.active.getStatusRenderingView(error.code))
            return res.render(theme.active.getStatusRenderingView(error.code), {
                status: error
            });
        }
    }
});

/**
 * generates the WebAuthn authentication options (challenge) for the signin via passkey,
 */
router.post(
    "/webauthn/options",
    bodyParser.json(),
    async (req: HTTPRequest<{}, {}, {}>, res: HTTPResponse) => {
        try {
            const options = await hook["session/signin/webauthn/options"]();
            return res.status(200).json(options);
        } catch (error) {
            const status =
                error instanceof Status
                    ? error
                    : new shared.status.Status(
                          403,
                          typeof error === "string" ? error : "invalid request"
                      );
            return res.status(status.code).json({ message: status.message });
        }
    }
);

/**
 * verifies the WebAuthn assertion for the signin via passkey and registers the session,
 */
router.post(
    "/webauthn/verify",
    bodyParser.json(),
    async (
        req: HTTPRequest<{}, {}, { challenge: string; credential: any }>,
        res: HTTPResponse
    ) => {
        try {
            const setting = core.cache.core.get<Setting>("setting");
            const { issuer, resource } = await hook["session/signin/webauthn/verify"](req.sessionID, req.body.challenge, req.body.credential);
            await session.registry.registerIssuer(
                req.session,
                resource as SessionIssuer,
                issuer.uuid,
                "backend"
            );
            return res.status(200).json({
                redirect: `/${setting.core.link.backend.namespace}`
            });
        } catch (error) {
            const status =
                error instanceof Status
                    ? error
                    : new shared.status.Status(
                          403,
                          typeof error === "string" ? error : "invalid request"
                      );
            return res.status(status.code).json({ message: status.message });
        }
    }
);

export default router;
