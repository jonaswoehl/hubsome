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
import { Status, StatusError } from "@src/scripts/shared/status.js";
import { getPathLocal } from "@src/scripts/shared/redirect.js";
import webhook from "@src/scripts/webhook/index.js";
import { getAppClient } from "@src/scripts/session/app-client.js";
import { authenticateBearer } from "@src/routes/api/shared.js";
import { attemptValid } from "@src/scripts/shared/attempt-limit.js";
import { limitPoll, limitRequest, limitVerify, renderStatusFrontend } from "./shared.js";
import { isBusinessActive } from "@src/scripts/session/member-template.js";

/**
 * the signin of an app - OAuth-like, with PKCE. its routes come first, `POST {/:target}` below would take
 * `/signin/code` and `/signin/token` otherwise:
 *
 * 1. the app opens `GET /signin/authorize?client_id&redirect_uri&state&code_challenge&code_challenge_method=S256&device`
 *    (optionally `&prompt=create`, which opens the signup page first, as in OpenID Connect) in a browser session of its own (ASWebAuthenticationSession on iOS). a registered client with one of its own
 *    redirect addresses is kept in the session as `app_authorize`
 * 2. the member signs in on the signin page of the theme, by passkey or by the code of the signin mail (a link of the
 *    mail would open another browser). the page is opened as `/signin?client=<client_id>`, so the theme can fit it
 *    to the app. once the session is signed in, the frontend sends it on to
 *    `/signin/authorize/continue`
 * 3. the instance sends the browser to `<redirect_uri>?code=…&state=…` - the code lives two minutes and opens nothing
 *    on its own
 * 4. the app sends `POST /signin/token` with the code and its PKCE verifier and gets a member token: an `access` token
 *    of the member, named after the device. `DELETE /signin/token` revokes it again
 *
 * a device without a browser (a TV) signs in with a code instead, like RFC 8628 - see `/signin/device/*` below
 */

/** the times of the app signin - see `signin.app` */
const appSignin = config.signin.app;

function renderStatus(req: HTTPRequest, res: HTTPResponse, code: number, message: string): Promise<HTTPResponse> {
    return renderStatusFrontend(req, res, new shared.status.Status(code, message));
}

/** 
 * the stable code of an error, e.g. `token_invalid` - like the errors of the api. nothing for one without 
 */
function toCode(status: Status): { code?: string } {
    return status instanceof StatusError && status.reason !== "error" ? { code: status.reason } : {};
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

/**
 * hands an app the member token of a member who signed it in - an `access` token of the member, named after the
 * device. listed among the devices of the member (`/api/member/<uuid>/device`), where it can be signed out
 */
async function issueMemberToken(resource: string, resourceUuid: string, clientId: string, name: string) {
    const member = (core.cache.core.get(resource) as unknown as MemberTemplate[] | null)
        ?.find(item => item.uuid === resourceUuid);
    if (!member || member.active === false || !isBusinessActive(resource, member)) {
        throw new Status(403, "the member is not active");
    }
    const created = await hook["token/access/create"]({
        resource,
        resource_uuid: resourceUuid,
        name,
        config: { client_id: clientId }
    });
    return {
        token: created.token,
        token_uuid: created.data.uuid,
        member: {
            resource,
            uuid: member.uuid,
            first_name: member.first_name,
            last_name: member.last_name,
            email: member.email
        }
    };
}

/** hands the waiting app its code, or sends the member to the signin first */
async function continueAuthorize(req: HTTPRequest, res: HTTPResponse): Promise<HTTPResponse | void> {
    const pending = req.session.app_authorize;
    if (!pending || Date.now() - pending.created_at > appSignin.pending_ms) {
        delete req.session.app_authorize;
        return renderStatus(req, res, 400, "the signin of the app expired - start it in the app again");
    }
    const member = getMemberOfSession(req);
    if (!member) {
        // stored before the browser follows - it does so at once, and would find no pending signin otherwise
        await saveSession(req);
        // the client id goes along as `?client=…`, so the theme can fit its signin page to the app (e.g. offer the
        // code of the signin mail rather than its link, which opens another browser). only a hint for the page: the
        // signin itself only goes on through `app_authorize` of the session. `prompt=create` opens the signup page
        // instead, for a member who has no account yet - while anyone may sign up, otherwise the signin
        const path = pending.prompt === "create" && session.signup.isOpen() ? "/signup" : "/signin";
        return res.redirect(`${path}?client=${encodeURIComponent(pending.client_id)}`);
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
        expires_at: new Date(Date.now() + appSignin.code_ms)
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
        const { client_id, redirect_uri, state, code_challenge, code_challenge_method, device, prompt } = req.query;
        const client = getAppClient(client_id, "authorization_code");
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
            prompt: prompt === "create" ? "create" : null,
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

router.post("/token", limitVerify, bodyParser.json({ limit: config.app.body_limit_signin }), async (req: HTTPRequest<{}, {}, Record<string, unknown>>, res: HTTPResponse) => {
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
        const client = getAppClient(client_id);
        const data = await issueMemberToken(
            authorization.resource,
            authorization.resource_uuid,
            String(client_id),
            config.device ?? client?.name ?? String(client_id)
        );
        return res.status(200).json({ status: "success", data });
    } catch (error) {
        const status = error instanceof Status ? error : new Status(500, "the token could not be issued");
        if (!(error instanceof Status)) {
            console.trace(error);
        }
        return res.status(status.code).json({ status: "error", error: status.message, ...toCode(status) });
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
        return res.status(status.code).json({ status: "error", error: status.message, ...toCode(status) });
    }
});

/**
 * the signin of a device without a browser (a TV), like RFC 8628:
 *
 * 1. the device sends `POST /signin/device/code` and shows the `user_code` with the address of the page to type it in
 *    (`/device` of the theme, `verification_uri`) - as a QR code too, with the code in it (`verification_uri_complete`)
 * 2. the member confirms it there, signed in in a browser, or in the app on their phone with its member token:
 *    `GET /signin/device/verify` names the app and the device, `POST /signin/device/confirm` approves or denies it
 * 3. meanwhile the device asks `POST /signin/device/token` every `interval` seconds - and gets the same member token as
 *    an app through `/signin/token` once the member approved it
 *
 * the signin is a token of the type `device_authorization`: the `device_code` stored as its hash, the `user_code` in
 * its config. until a member confirms it, it belongs to no one - the resource `device` with a uuid of its own - and is
 * moved to the member then. it is used up once the device took its token, and expires after ten minutes otherwise
 */

/** 
 * a new user code - by default 8 of 20 letters, about 34 bits 
 */
function createUserCode(): string {
    const { alphabet, length } = config.signin.device.user_code;
    let code = "";
    for (let index = 0; index < length; index++) {
        code += alphabet[crypto.randomInt(alphabet.length)];
    }
    return code;
}

/** 
 * a user code as typed - any case, with or without the dash or spaces - in the form it is stored in, or null 
 */
function normalizeUserCode(value: unknown): string | null {
    if (typeof value !== "string") {
        return null;
    }
    const code = value.toUpperCase().replace(/[\s-]/g, "");
    const { alphabet, length } = config.signin.device.user_code;
    return code.length === length && [...code].every(letter => alphabet.includes(letter)) ? code : null;
}

/** 
 * a user code to show - e.g. `BCDF-GHJK` 
 */
function formatUserCode(code: string): string {
    const half = Math.ceil(code.length / 2);
    return `${code.slice(0, half)}-${code.slice(half)}`;
}

/** 
 * the member who confirms a device: the app on a phone with its member token, or a signed in browser 
 */
async function getConfirmingMember(req: HTTPRequest): Promise<{ resource: string; uuid: string }> {
    if (req.headers.authorization) {
        const authenticated = await authenticateBearer(req.headers.authorization);
        if (!authenticated.member) {
            throw new Status(403, "only a member confirms a device");
        }
        return { 
            resource: authenticated.member.resource, 
            uuid: authenticated.member.uuid 
        };
    }
    const member = getMemberOfSession(req);
    if (!member) {
        throw new Status(401, "sign in to confirm a device");
    }
    return member;
}

/** 
 * a pending device signin of a user code, for the member who confirms it - counted against their limit 
 * */
async function getPendingDevice(req: HTTPRequest, member: { uuid: string }, value: unknown) {
    if (!attemptValid(`device_confirm:${member.uuid}`, config.signin.device.confirm_limit.attempts, config.signin.device.confirm_limit.window_ms)) {
        throw new Status(429, "too many codes tried - try again later");
    }
    const code = normalizeUserCode(value);
    const pending = code ? await database.token.data.getValidByConfigValue("device_authorization", "user_code", code) : null;
    if (!pending || pending.config?.status !== "pending") {
        throw new Status(404, "the code is unknown, expired or used already");
    }
    return pending;
}

/**
 * 
 */
function sendError(res: HTTPResponse, error: unknown, fallback: string): HTTPResponse {
    const status = error instanceof Status ? error : new Status(500, fallback);
    if (!(error instanceof Status)) {
        console.trace(error);
    }
    return res.status(status.code).json({ status: "error", error: status.message, ...toCode(status) });
}

router.post("/device/code", limitRequest, bodyParser.json({ limit: config.app.body_limit_signin }), async (req: HTTPRequest<{}, {}, Record<string, unknown>>, res: HTTPResponse) => {
    try {
        const { client_id, device } = req.body ?? {};
        const client = getAppClient(client_id, "device_code");
        if (!client) {
            throw new Status(400, "unknown app");
        }
        // a code in use by another device is drawn again - with 20^8 codes that hardly ever happens
        let userCode = createUserCode();
        for (let attempt = 0; attempt < 5 && await database.token.data.getValidByConfigValue("device_authorization", "user_code", userCode); attempt++) {
            userCode = createUserCode();
        }
        const deviceCode = shared.token.create(32);
        await database.token.data.create({
            resource: "device",
            resource_uuid: shared.uuid.create(),
            type: "device_authorization",
            token: deviceCode,
            config: {
                client_id: client.id,
                device: typeof device === "string" && device.trim() ? device.trim().slice(0, 100) : null,
                user_code: userCode,
                status: "pending",
                interval: config.signin.device.interval_seconds,
                last_poll_at: null
            },
            expires_at: new Date(Date.now() + config.signin.device.expires_ms)
        });
        const verification = `${req.protocol}://${req.get("host") ?? req.hostname}/device`;
        return res.status(200).json({
            status: "success",
            data: {
                device_code: deviceCode,
                user_code: formatUserCode(userCode),
                verification_uri: verification,
                verification_uri_complete: `${verification}?code=${formatUserCode(userCode)}`,
                expires_in: Math.round(config.signin.device.expires_ms / 1000),
                interval: config.signin.device.interval_seconds
            }
        });
    } catch (error) {
        return sendError(res, error, "the signin of the device could not be started");
    }
});

/**
 * answers what became of a device signin - `authorization_pending`, `slow_down` (with the new `interval`),
 * `access_denied` or `expired_token` as the `error` of a 400, the member token once it was approved
 */
router.post("/device/token", limitPoll, bodyParser.json({ limit: config.app.body_limit_signin }), async (req: HTTPRequest<{}, {}, Record<string, unknown>>, res: HTTPResponse) => {
    try {
        const { client_id, device_code } = req.body ?? {};
        if (typeof device_code !== "string" || !device_code) {
            throw new Status(400, "device_code is required");
        }
        const pending = await database.token.data.getValid(device_code, "device_authorization");
        if (!pending) {
            return res.status(400).json({ status: "error", error: "expired_token" });
        }
        // the state of the pending code - not the configuration of the instance, which holds the intervals
        const pendingConfig = pending.config ?? {};
        if (pendingConfig.client_id !== client_id) {
            throw new Status(400, "the code was issued to another app");
        }
        const now = Date.now();
        const interval = Number(pendingConfig.interval) || config.signin.device.interval_seconds;
        if (pendingConfig.last_poll_at && now - Number(pendingConfig.last_poll_at) < interval * 1000) {
            const slower = interval + config.signin.device.slow_down_seconds;
            await database.token.data.update(pending.uuid, { config: { ...pendingConfig, interval: slower, last_poll_at: now } });
            return res.status(400).json({ status: "error", error: "slow_down", interval: slower });
        }
        if (pendingConfig.status === "pending") {
            await database.token.data.update(pending.uuid, { config: { ...pendingConfig, last_poll_at: now } });
            return res.status(400).json({ status: "error", error: "authorization_pending", interval });
        }
        // used up either way - the device asks once more at most
        await database.token.data.remove(pending.uuid);
        if (pendingConfig.status !== "approved") {
            return res.status(400).json({ status: "error", error: "access_denied" });
        }
        const client = getAppClient(client_id, "device_code");
        const data = await issueMemberToken(
            pending.resource,
            pending.resource_uuid,
            String(client_id),
            pendingConfig.name ?? pendingConfig.device ?? client?.name ?? String(client_id)
        );
        return res.status(200).json({ status: "success", data });
    } catch (error) {
        return sendError(res, error, "the token could not be issued");
    }
});

/** 
 * the app and the device a user code belongs to - for the member to see what they confirm 
 */
router.get("/device/verify", limitVerify, async (req: HTTPRequest<{}, {}, {}, Record<string, string | undefined>>, res: HTTPResponse) => {
    try {
        const member = await getConfirmingMember(req);
        const pending = await getPendingDevice(req, member, req.query.user_code);
        const client = getAppClient(pending.config?.client_id);
        return res.status(200).json({
            status: "success",
            data: {
                user_code: formatUserCode(String(pending.config?.user_code)),
                client: { id: client?.id ?? pending.config?.client_id, name: client?.name ?? null },
                device: pending.config?.device ?? null,
                expires_at: pending.expires_at
            }
        });
    } catch (error) {
        return sendError(res, error, "the code could not be checked");
    }
});

/**
 * approves or denies a device - `approve` true signs the device in as the member, under `name` if given (or the name
 * the device sent). json only: a form of another site can not send it in the name of a signed in browser
 */
router.post("/device/confirm", limitVerify, bodyParser.json({ limit: config.app.body_limit_signin }), async (req: HTTPRequest<{}, {}, Record<string, unknown>>, res: HTTPResponse) => {
    try {
        const member = await getConfirmingMember(req);
        const { user_code, approve, name } = req.body ?? {};
        if (typeof approve !== "boolean") {
            throw new Status(400, "approve is required");
        }
        const pending = await getPendingDevice(req, member, user_code);
        const config = pending.config ?? {};
        if (!approve) {
            await database.token.data.update(pending.uuid, { config: { ...config, status: "denied" } });
            return res.status(200).json({ status: "success", data: { approved: false } });
        }
        await database.token.data.update(pending.uuid, {
            resource: member.resource,
            resource_uuid: member.uuid,
            config: {
                ...config,
                status: "approved",
                name: typeof name === "string" && name.trim() ? name.trim().slice(0, 100) : config.device ?? null
            }
        });
        return res.status(200).json({ status: "success", data: { approved: true } });
    } catch (error) {
        return sendError(res, error, "the device could not be confirmed");
    }
});

/**
 * signs the session in with the 6-digit code of the signin mail - for a browser the link would not open in. answers
 * where to go next: on to the waiting app signin, or to the start
 */
router.post(
    "/code",
    limitVerify,
    bodyParser.json({ limit: config.app.body_limit_signin }),
    bodyParser.urlencoded({ extended: true, limit: config.app.body_limit_signin }),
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
            return res.status(status.code).json({ status: "error", error: status.message, ...toCode(status) });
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
    bodyParser.urlencoded({ extended: true, limit: config.app.body_limit_signin }),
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
        // e.g. a link used already or expired - with the status page of the theme, see `renderStatusFrontend`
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
    bodyParser.json({ limit: config.app.body_limit_signin }),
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
    bodyParser.json({ limit: config.app.body_limit_signin }),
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
