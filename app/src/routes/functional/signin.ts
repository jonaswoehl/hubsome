import type {
    Setting,
    HTTPRequest,
    HTTPResponse,
    Environment,
    BrowserEnvironment,
    MemberTemplate,
    SessionIssuer
} from "@types";

import express, { type NextFunction } from "express";
const router = express.Router();
import path from "path";
import bodyParser from "body-parser";
import crypto from "crypto";

import * as config from "@src/config.js";

import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
import core from "@src/scripts/core/index.js";
import session from "@src/scripts/session/index.js";
import theme from "@src/scripts/theme/index.js";
import hook from "@src/scripts/hook/index.js";
import { Status } from "@src/scripts/shared/status.js";
import { getPathLocal } from "@src/scripts/shared/redirect.js";
import webhook from "@src/scripts/webhook/index.js";
import { getAppClient } from "@src/scripts/session/app-client.js";
import { authenticateBearer } from "@src/routes/api/shared.js";
import { limitRequest, limitVerify, renderStatusFrontend } from "./shared.js";

/**
 * the signin of an app - OAuth-like, with PKCE. its routes come first, `POST {/:target}` below would take
 * `/signin/code` and `/signin/token` otherwise:
 *
 * 1. the app opens `GET /signin/authorize?client_id&redirect_uri&state&code_challenge&code_challenge_method=S256&device`
 *    in a browser session of its own (ASWebAuthenticationSession on iOS). a registered client with one of its own
 *    redirect addresses is kept in the session as `app_authorize`
 * 2. the member signs in on the signin page of the theme, by passkey or by the code of the signin mail (a link of the
 *    mail would open another browser). once the session is signed in, the frontend sends it on to
 *    `/signin/authorize/continue` (routes/frontend/index.ts)
 * 3. the instance sends the browser to `<redirect_uri>?code=…&state=…` - the code lives two minutes and opens nothing
 *    on its own
 * 4. the app sends `POST /signin/token` with the code and its PKCE verifier and gets a member token: an `access` token
 *    of the member, named after the device. `DELETE /signin/token` revokes it again
 */

/** how long a started app signin waits for the member */
const pendingMs = 15 * 60 * 1000;
/** how long a code is valid */
const codeMs = 2 * 60 * 1000;

function renderStatus(req: HTTPRequest, res: HTTPResponse, code: number, message: string): Promise<HTTPResponse> {
    return renderStatusFrontend(req, res, new shared.status.Status(code, message));
}

/** the S256 challenge of a verifier - base64url of its sha-256 */
function getChallenge(verifier: string): string {
    return crypto.createHash("sha256").update(verifier).digest("base64url");
}

/** whether the session is signed in as a member (or a member of a resource on the member template) */
function getMemberOfSession(req: HTTPRequest): { resource: SessionIssuer; uuid: string } | null {
    const issuer = req.session.issuer?.frontend;
    if (!req.session.signin?.frontend || !issuer?.uuid || !session.memberTemplate.isMemberTemplate(issuer.resource)) {
        return null;
    }
    return { resource: issuer.resource as SessionIssuer, uuid: issuer.uuid };
}

function saveSession(req: HTTPRequest): Promise<void> {
    return new Promise((resolve, reject) => req.session.save(error => error ? reject(error) : resolve()));
}

/** hands the waiting app its code, or sends the member to the signin first */
async function continueAuthorize(req: HTTPRequest, res: HTTPResponse): Promise<HTTPResponse | void> {
    const pending = req.session.app_authorize;
    if (!pending || Date.now() - pending.created_at > pendingMs) {
        delete req.session.app_authorize;
        return renderStatus(req, res, 400, "the signin of the app expired - start it in the app again");
    }
    const member = getMemberOfSession(req);
    if (!member) {
        // stored before the browser follows - it does so at once, and would find no pending signin otherwise
        await saveSession(req);
        return res.redirect("/signin");
    }
    const code = shared.token.create(32);
    await database.token.data.create({
        resource: member.resource,
        resource_uuid: member.uuid,
        type: "authorization",
        token: code,
        config: {
            client_id: pending.client_id,
            redirect_uri: pending.redirect_uri,
            code_challenge: pending.code_challenge,
            device: pending.device
        },
        expires_at: new Date(Date.now() + codeMs)
    });
    delete req.session.app_authorize;
    await saveSession(req);
    const target = new URL(pending.redirect_uri);
    target.searchParams.set("code", code);
    target.searchParams.set("state", pending.state);
    return res.redirect(target.toString());
}

router.get("/authorize", async (req: HTTPRequest<{}, {}, {}, Record<string, string | undefined>>, res: HTTPResponse) => {
    try {
        const { client_id, redirect_uri, state, code_challenge, code_challenge_method, device } = req.query;
        const client = getAppClient(client_id);
        // nothing is sent anywhere unless the client and its address are known - no open redirect
        if (!client || typeof redirect_uri !== "string" || !client.redirect_uri.includes(redirect_uri)) {
            return renderStatus(req, res, 400, "unknown app or redirect address");
        }
        if (typeof state !== "string" || state.length < 8 || state.length > 200) {
            return renderStatus(req, res, 400, "missing state");
        }
        if (code_challenge_method !== "S256" || typeof code_challenge !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(code_challenge)) {
            return renderStatus(req, res, 400, "a code challenge with the method S256 is required");
        }
        req.session.app_authorize = {
            client_id: client.id,
            redirect_uri,
            state,
            code_challenge,
            device: typeof device === "string" && device.trim() ? device.trim().slice(0, 100) : null,
            created_at: Date.now()
        };
        return await continueAuthorize(req, res);
    } catch (error) {
        console.trace(error);
        return renderStatus(req, res, 500, "the signin of the app failed");
    }
});

router.get("/authorize/continue", async (req: HTTPRequest, res: HTTPResponse) => {
    try {
        return await continueAuthorize(req, res);
    } catch (error) {
        console.trace(error);
        return renderStatus(req, res, 500, "the signin of the app failed");
    }
});

router.post("/token", limitVerify, bodyParser.json(), async (req: HTTPRequest<{}, {}, Record<string, unknown>>, res: HTTPResponse) => {
    try {
        const { code, code_verifier, client_id, redirect_uri } = req.body ?? {};
        if (typeof code !== "string" || typeof code_verifier !== "string" || !/^[A-Za-z0-9._~-]{43,128}$/.test(code_verifier)) {
            throw new Status(400, "code and code_verifier are required");
        }
        const authorization = await database.token.data.getValid(code, "authorization");
        if (!authorization) {
            throw new Status(400, "invalid code");
        }
        // used up whatever happens next - a code is tried once
        await database.token.data.remove(authorization.uuid);
        const config = authorization.config ?? {};
        if (config.client_id !== client_id || config.redirect_uri !== redirect_uri) {
            throw new Status(400, "the code was issued to another app");
        }
        if (getChallenge(code_verifier) !== config.code_challenge) {
            throw new Status(400, "the code verifier does not match");
        }
        const member = (core.cache.core.get(authorization.resource as string) as unknown as MemberTemplate[] | null)
            ?.find(item => item.uuid === authorization.resource_uuid);
        if (!member || member.active === false) {
            throw new Status(403, "the member is not active");
        }
        const client = getAppClient(client_id);
        const created = await hook["token/access/create"]({
            resource: authorization.resource,
            resource_uuid: authorization.resource_uuid,
            name: config.device ?? client?.name ?? String(client_id),
            config: { client_id }
        });
        return res.status(200).json({
            status: "success",
            data: {
                token: created.token,
                token_uuid: created.data.uuid,
                member: {
                    resource: authorization.resource,
                    uuid: member.uuid,
                    first_name: member.first_name,
                    last_name: member.last_name,
                    email: member.email
                }
            }
        });
    } catch (error) {
        const status = error instanceof Status ? error : new Status(500, "the token could not be issued");
        if (!(error instanceof Status)) {
            console.trace(error);
        }
        return res.status(status.code).json({ status: "error", error: status.message });
    }
});

router.delete("/token", async (req: HTTPRequest, res: HTTPResponse) => {
    try {
        const authenticated = await authenticateBearer(req.headers.authorization);
        if (!authenticated.member) {
            throw new Status(400, "only a member token signs out here");
        }
        await hook["token/delete"](authenticated.member.token_uuid);
        return res.status(200).json({ status: "success", data: null });
    } catch (error) {
        const status = error instanceof Status ? error : new Status(500, "the device could not be signed out");
        return res.status(status.code).json({ status: "error", error: status.message });
    }
});

/**
 * signs the session in with the 6-digit code of the signin mail - for a browser the link would not open in. answers
 * where to go next: on to the waiting app signin, or to the start
 */
router.post(
    "/code",
    limitVerify,
    bodyParser.json(),
    bodyParser.urlencoded({ extended: true }),
    async (req: HTTPRequest<{}, {}, { email?: string; code?: string }>, res: HTTPResponse) => {
        try {
            const { issuer, resource } = await hook["session/signin/code"](String(req.body?.email ?? ""), String(req.body?.code ?? ""));
            if ("guest" in req.session) {
                const guestData = await database.guest.data.getBySessionId(req.sessionID);
                if (guestData) {
                    await hook["guest/delete"](guestData.uuid);
                }
                delete req.session.guest;
            }
            core.cache.session.clearBySession(req.sessionID);
            session.registry.register(req.sessionID, resource, issuer.uuid);
            await session.registry.registerIssuer(req.session, resource as SessionIssuer, issuer.uuid, "frontend");
            const eventUuid = await database.event.data.create({ resource, resource_uuid: issuer.uuid, event: "signin" });
            webhook.dispatch.dispatchEventByUuid(eventUuid);
            // the page goes on right away - to a session that has to be signed in by then
            await saveSession(req);
            return res.status(200).json({
                status: "success",
                data: { redirect: req.session.app_authorize ? "/signin/authorize/continue" : "/" }
            });
        } catch (error) {
            const status = error instanceof Status ? error : new Status(403, "invalid code");
            return res.status(status.code).json({ status: "error", error: status.message });
        }
    }
);

/**
 * Usage: 
 * frontend: `<form action="/signin" method="post"></form>`
 * backend: `<form action="/signin/backend" method="post"></form>`
 */
router.post(
    "{/:target}",
    limitRequest,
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
            // e.g. 429 for too many requests - the status of the error, 403 for anything else
            return res.status(error instanceof Status ? error.code : 403).send(html);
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
                // checked again - a token stored before the check came may carry any address
                return res.redirect(getPathLocal(token.config?.redirect) ?? "/");
        }
    } catch (error) {
        console.trace(error)
        const status = error instanceof Status
            ? error
            : new shared.status.Status(403, typeof error === "string" ? error : null);
        // e.g. a link used already or expired - with the status page of the theme, see `renderStatusFrontend` in routes/functional/shared.ts
        return await renderStatusFrontend(req, res, status);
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
 * generates the WebAuthn authentication options (challenge) for the signin via passkey
 * usage:
 * frontend: `fetch("/signin/webauthn/options", { method: "POST" })`
 * backend: `fetch("/signin/webauthn/options/backend", { method: "POST" })`
 */
router.post(
    "/webauthn/options{/:target}",
    limitVerify,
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
    limitVerify,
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
                    : getPathLocal(req.body.redirect) ?? "/"
            });
        } catch (error) {
            return sendWebauthnError(res, error);
        }
    }
);

export default router;
