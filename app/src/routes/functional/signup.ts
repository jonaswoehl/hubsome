import type {
    HTTPRequest,
    HTTPResponse,
    SessionIssuer
} from "@types";

import express, { type NextFunction } from "express";
const router = express.Router();
import path from "path";
import bodyParser from "body-parser";

import * as config from "@src/config.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import hook from "@src/scripts/hook/index.js";
import session from "@src/scripts/session/index.js";
import shared from "@src/scripts/shared/index.js";
import theme from "@src/scripts/theme/index.js";
import { Status } from "@src/scripts/shared/status.js";
import { getPathLocal } from "@src/scripts/shared/redirect.js";
import { limitRequest } from "./shared.js";

/**
 * resolves the view a status is rendered into. a signup only ever concerns the frontend - there is
 * no self service registration into the backend - so unlike `functional/password-reset.ts` this has
 * no target to split on
 */
function getViewPath(code: number): { directory: string; name: string } {
    const themeActive = core.cache.theme.get("data");
    if (!themeActive) {
        throw "can not get active theme";
    }
    return {
        directory: path.join(config.app.theme.path_absolute, themeActive.file.name, "views"),
        name: `${theme.active.getStatusRenderingView(code)}.hbs`
    };
}

async function renderStatus(
    req: HTTPRequest,
    res: HTTPResponse,
    status: Status,
    context?: Record<string, any>
): Promise<HTTPResponse> {
    const view = getViewPath(status.code);
    const cache = core.cache.session.get(req.sessionID, "frontend", true);
    const html = await core.engine.frontend.renderViewFromFile(
        path.join(view.directory, view.name),
        { ...cache, status, route: "signup", ...context }
    );
    return res.status(status.code).send(html);
}

/**
 * POST request
 * asks for a signup link.
 * usage in html forms:
 * <form action="/signup" method="post"></form>
 * for a custom resource built on the member template:
 * <form action="/signup?resource=subscriber" method="post"></form>
 *
 * answers the same way whether or not the address is already taken - the form is public, so a
 * distinguishable answer would turn it into an account lookup. see hook session/signup/request.
 * a signup that is switched off for the instance is the exception and answers 403, because that
 * says nothing about any account
 */
router.post(
    "/",
    limitRequest,
    bodyParser.urlencoded({ extended: true, limit: config.app.body_limit_signin }),
    async function (
        req: HTTPRequest<
            {},
            {},
            { email: string; first_name?: string; last_name?: string; gender_uuid?: string },
            { resource?: string; path?: string; redirect?: string }
        >,
        res: HTTPResponse,
        next: NextFunction
    ) {
        try {
            await hook["session/signup/request"](req.sessionID, req.body.email, {
                resource: req.query.resource,
                first_name: req.body.first_name,
                last_name: req.body.last_name,
                gender_uuid: req.body.gender_uuid,
                redirect: req.query.redirect,
                path: req.query.path
            });
            return await renderStatus(req, res, new shared.status.Status(200), {
                signup: {
                    requested: true,
                    email: req.body.email
                }
            });
        } catch (error) {
            const status = error instanceof Status
                ? error
                : new shared.status.Status(403, typeof error === "string" ? error : "invalid request");
            try {
                return await renderStatus(req, res, status);
            } catch (renderError) {
                return next(renderError);
            }
        }
    }
);

/**
 * POST request
 * redeems the token and creates the account.
 * usage in html forms:
 * <form action="/signup/execute" method="post"> with a hidden token and a password input
 *
 * under the `direct` mode the session is started here: the mailed link is the same proof of mailbox
 * ownership a magic signin link is, so there is nothing left to ask for. under `approval` the
 * account exists but is inactive, and the pending page is rendered instead of a session
 */
router.post(
    "/execute",
    bodyParser.urlencoded({ extended: true, limit: config.app.body_limit_signin }),
    async function (
        req: HTTPRequest<
            {},
            {},
            { token: string; password?: string; first_name?: string; last_name?: string; gender_uuid?: string },
            { redirect?: string }
        >,
        res: HTTPResponse,
        next: NextFunction
    ) {
        try {
            const { issuer, resource, active, config } = await hook["session/signup/execute"](
                req.body.token,
                {
                    password: req.body.password,
                    first_name: req.body.first_name,
                    last_name: req.body.last_name,
                    gender_uuid: req.body.gender_uuid
                }
            );
            if (!active) {
                return await renderStatus(req, res, new shared.status.Status(200), {
                    signup: {
                        completed: true,
                        pending: true,
                        resource,
                        issuer
                    }
                });
            }
            // a guest cart and a member cart can not both belong to one session, the same handover
            // `functional/signin.ts` makes when a magic link is redeemed
            if ("guest" in req.session) {
                const guestData = await database.guest.data.getBySessionId(req.sessionID);
                if (guestData) {
                    await hook["guest/delete"](guestData.uuid);
                }
                delete req.session.guest;
            }
            await session.registry.registerIssuer(
                req.session,
                resource as SessionIssuer,
                issuer.uuid,
                "frontend"
            );
            return res.redirect(getPathLocal(req.query.redirect) ?? getPathLocal(config.redirect) ?? "/");
        } catch (error) {
            const status = error instanceof Status
                ? error
                : new shared.status.Status(403, typeof error === "string" ? error : "invalid request");
            try {
                return await renderStatus(req, res, status);
            } catch (renderError) {
                return next(renderError);
            }
        }
    }
);

/**
 * GET request
 * the page behind the mailed link.
 *
 * the route only guards the token and then hands over: a valid one falls through to the frontend,
 * where the theme renders its own `signup` page and reads the token from the query. without a token
 * it falls through as well, so the same page can carry the "request a link" form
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
        await hook["session/signup/verify"](req.query.token);
        return next();
    } catch (error) {
        const status = error instanceof Status
            ? error
            : new shared.status.Status(403, typeof error === "string" ? error : "invalid token");
        try {
            return await renderStatus(req, res, status);
        } catch (renderError) {
            return next(renderError);
        }
    }
});

export default router;
