import express, {
    type NextFunction,
    type Request,
    type Response
} from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { slowDown } from "express-slow-down";
import bodyParser from "body-parser";
import cors from "cors";

const router = express.Router();

import * as config from "@src/config.js";
import shared from "@src/scripts/shared/index.js";
import * as apiShared from "@src/routes/api/shared.js";
import route from "@src/scripts/route/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";

import routeBackup from "./backup.js";
import routeStatus from "./status.js";
import routeHealth from "./health.js";
import routeStatusInstance from "./status-instance.js";
import routeOrder from "./order.js";
import routeResource from "./resource.js";
import routeLinkage from "./linkage.js";
import routeMedia from "./media.js";
import routeMemberAccess from "./member-access.js";
import routeNative from "./native.js";
import routeSetting from "./setting.js";
import routeTheme from "./theme.js";

import { matchApiCustomEndpoint } from "@src/scripts/theme/active.js";
import { getApiMember } from "@src/scripts/api/guard.js";
import { runWithEventContext } from "@src/scripts/hook/event/context.js";
import { getMemberToken } from "@src/scripts/route/context.js";
import { routeApiOnly, sendJson } from "@src/routes/api/shared.js";

import { registerIssuer, register } from "@src/scripts/session/registry.js";
import type {
    ClientUUID,
    HTTPMethod,
    HTTPRequest,
    HTTPResponse,
    ResourceUUID,
    Setting,
    SessionIssuerResourceAPI
} from "@src/types/index.js";
import { sessionClient } from "@src/scripts/socket/connection.js";
import { runUntrusted } from "@src/scripts/shared/sanitize.js";
import { decryptOrNull } from "@src/scripts/shared/password.js";
import crypto from "crypto";
import { isBusinessActive } from "@src/scripts/session/member-template.js";
const session = {
    registry: {
        register,
        registerIssuer
    }
};

const api = {
    shared: apiShared
};

router.use(cors());

// limit response times
const speedLimit = slowDown({
    windowMs: 1 * 60 * 1000, // 2 minutes
    delayAfter: 100,
    delayMs: function (hits) {
        return hits * hits * 100;
    }
});
router.use(speedLimit);

// public
// does not require an auth bearer token
router.use("/health", routeHealth);
// what a client needs to know about the instance before it signs in
router.use("/status/instance", routeStatusInstance);

// ----------
// permissions
// ----------
// verify that the request is authorized
router.use(
    // no path pattern here on purpose: a wildcard mount like "/*" makes express trim
    // req.path down to "/" for the duration of this handler (the matched prefix - which
    // for a "*" segment is the whole path - gets stripped before the layer runs), which
    // broke every request with "no endpoint provided"; an unpathed .use() runs for every
    // request without touching req.path
    async function (
        req: HTTPRequest,
        res: HTTPResponse,
        next: NextFunction
    ): Promise<HTTPResponse | void> {
        // get the current timestamp for calculating the execution time
        res.locals.execution_start = performance.now();
        try {
            // the first path segment, e.g. "article", "backup", "linkage" - built-in
            // resources are always identified this way, custom endpoints may use any
            // number of additional segments after it (see matchApiCustomEndpoint)
            const endpoint = req.path.split("/").filter(Boolean).at(0);
            if (!endpoint) {
                throw "no endpoint provided";
            }
            // Sec-Fetch-Site is set by the browser itself and can't be manipulated by the caller
            // since theoretically it can be set by third party tools like postman, additionally the client uuid is validated against the session id
            res.locals.trusted_frontend = (() => {
                const isSameOrigin = req.headers["sec-fetch-site"] === "same-origin";
                if (!isSameOrigin) return false
                const clientUuid = req.headers["x-hubsome-client-uuid"] as ClientUUID | undefined;
                if (!clientUuid) return false
                // an endpoint answered without a session has no clients to check against
                if (!req.session) return false
                const clientUuidValidForSession = sessionClient.get(req.session.id)?.has(clientUuid);
                if (!clientUuidValidForSession) return false
                return true
            })();
            const customEndpointMatch = matchApiCustomEndpoint(
                req.method.toLowerCase() as HTTPMethod,
                req.path
            );
            res.locals.restricted = (function () {
                if (!customEndpointMatch) {
                    return true;
                }
                // internal endpoints trust same-origin frontend fetch()
                // calls the same way they already trust the {{#api}}
                // helper - no bearer required from either
                if (
                    customEndpointMatch.definition.internal &&
                    res.locals.trusted_frontend
                ) {
                    return false;
                }
                return customEndpointMatch.definition.restricted;
            })();
            if (res.locals.restricted) {
                if (!req.headers.authorization) {
                    throw new shared.status.Status(
                        401,
                        "no authorization header provided"
                    );
                }
                if (req.headers.authorization.split(" ")[0] !== "Bearer") {
                    throw "token must be provided as Bearer";
                }
            }
            const token = res.locals.restricted
                ? req.headers.authorization?.split(" ").at(1)
                : null;
            switch (endpoint) {
                case "linkage":
                    const setting = core.cache.core.get("setting");
                    // stored encrypted - compared in constant time
                    if (
                        !token ||
                        !setting.core.linkage.server?.some(function (item: { token: string }) {
                            const stored = Buffer.from(decryptOrNull(item.token, "a token of the linkage") ?? "");
                            const given = Buffer.from(token);
                            return stored.length > 0 && stored.length === given.length && crypto.timingSafeEqual(stored, given);
                        })
                    ) {
                        throw new shared.status.Status(
                            403,
                            "no linkage api found for token"
                        );
                    }
                    break;
                default: {
                    // a member token opens what the member access rules allow, wherever it is used - but for an
                    // endpoint answered without a session, which is public and acts for nobody
                    if (req.headers.authorization?.startsWith("Bearer ") && customEndpointMatch?.definition.session !== false) {
                        const authenticated = await api.shared.authenticateBearer(req.headers.authorization)
                            .catch(error => {
                                if (res.locals.restricted) {
                                    throw error;
                                }
                                return null;
                            });
                        if (authenticated?.member) {
                            res.locals.member_access = authenticated.member;
                            res.locals.restricted = false;
                            break;
                        }
                        // a key acting for a member is answered as if the member were signed in with a member token -
                        // within the rights of the key, which every route of a member checks as well (`api_member`)
                        const member = authenticated?.api ? getApiMember(authenticated.api) : null;
                        if (authenticated?.api && member) {
                            const memberItem = core.cache.core.findResourceByKey<{ active?: boolean; business_uuid?: string | null }>(member.resource, "uuid", member.uuid);
                            if (!memberItem || memberItem.active === false || !isBusinessActive(member.resource, memberItem)) {
                                throw new shared.status.Status(403, `the member the api key acts for (${member.resource} ${member.uuid}) does not exist or is suspended`);
                            }
                            if (!authenticated.api.config.access.permission.read) {
                                throw "permission for action 'read' not found";
                            }
                            res.locals.session.api = authenticated.api;
                            res.locals.api_member = member;
                            res.locals.member_access = {
                                resource: member.resource,
                                uuid: member.uuid,
                                token_uuid: authenticated.api.uuid,
                                // a session of its own per key and member - a member changed on the key starts anew
                                session_key: `api_member:${authenticated.api.uuid}:${member.uuid}`
                            };
                            res.locals.restricted = false;
                            break;
                        }
                    }
                    if (!res.locals.restricted) {
                        break;
                    }
                    const apiData = await api.shared.authenticateBearerToken(
                        req.headers.authorization
                    );
                    // additional, /api-specific permission check on top of the
                    // shared token/api validation above
                    if (!apiData.config.access.permission.read) {
                        // write a record to the database for statistics
                        // await database.event.data.create("api", apiData.uuid, "request_error-permission");
                        throw "permission for action 'read' not found";
                    }
                    res.locals.session.api = apiData;
                    break;
                }
            }
            next();
        } catch (error) {
            // handling of global error
            return sendJson(res, error instanceof shared.status.Status ? error.code : 500, {
                status: "error",
                time: api.shared.getExecutionTime(res.locals.execution_start),
                error
            });
        }
    }
);

router.use(function (req: HTTPRequest, res: HTTPResponse, next: NextFunction): void {
    const regexList = /LIST\((.*)\)/;
    // express 5 parses the query again on every read of `req.query`, so a converted list is kept on a
    // copy that replaces it for the rest of the request
    const query: Record<string, any> = { ...req.query };
    let converted = false;
    for (const key in query) {
        const list = query[key]?.toString().match(regexList)?.at(1);
        if (!list) {
            continue;
        }
        query[key] = list.split(",");
        converted = true;
    }
    if (converted) {
        Object.defineProperty(req, "query", {
            value: query,
            writable: true,
            configurable: true,
            enumerable: true
        });
    }
    next();
});

router.use("/linkage", routeLinkage);

/**
 * who a request of the instance's own pages acts for: the user signed in to the backend if it comes from
 * a backend page, otherwise the member signed in to the frontend. a session may be signed in to both,
 * so the page the request comes from decides
 */
function getSessionActor(req: HTTPRequest): ResourceUUID | null {
    const { issuer, signin } = req.session;
    const setting = core.cache.core.get<Setting>("setting");
    const fromBackend = (() => {
        try {
            return req.headers.referer
                ? new URL(req.headers.referer).pathname.startsWith(`/${setting.core.link.backend.namespace}`)
                : false;
        } catch {
            return false;
        }
    })();
    if (fromBackend) {
        return signin?.backend && issuer?.backend?.uuid && issuer.backend.resource !== "setup"
            ? issuer.backend.uuid
            : null;
    }
    return signin?.frontend && issuer?.frontend?.uuid && issuer.frontend.resource !== "guest"
        ? issuer.frontend.uuid
        : null;
}


// from here on only api issuers and caching are actived
router.use(async function (
    req: HTTPRequest,
    res: HTTPResponse,
    next
): Promise<HTTPResponse | void> {
    // a member token: answered from the session context of the member, see `getMemberToken` in scripts/route/context.ts
    if (res.locals.member_access) {
        const segment = req.path.split("/").filter(Boolean).at(0) ?? "";
        if (routeApiOnly.includes(segment)) {
            return sendJson(res, 403, {
                status: "error",
                time: api.shared.getExecutionTime(res.locals.execution_start),
                error: `/api/${segment} is not open to member tokens`,
                code: "member_token_not_allowed"
            });
        }
        try {
            await getMemberToken(res.locals.member_access, req);
        } catch (error) {
            console.error("can not build the context of a member token", error);
            return sendJson(res, 503, {
                status: "error",
                time: api.shared.getExecutionTime(res.locals.execution_start),
                error: "the member of the token can not be loaded"
            });
        }
        runWithEventContext({ created_by: res.locals.member_access.uuid }, () => next());
        return;
    }
    if (!res.locals.restricted) {
        // a request of the instance's own pages (`fetchApi`, `{{#api}}`) acts for whoever is signed in
        // with the session - an untrusted public request acts for nobody
        const createdBy = res.locals.trusted_frontend
            ? getSessionActor(req)
            : null;
        runWithEventContext({ created_by: createdBy }, () => next());
        return;
    }
    if (!res.locals.session.api) {
        throw "can not find api data";
    }
    if (!res.locals.session.issuer?.api) {
        await session.registry.registerIssuer(
            req.session,
            "api",
            res.locals.session.api.uuid,
            "api"
        );
    }
    session.registry.register(
        req.sessionID,
        "api",
        res.locals.session.api.uuid
    );
    if (req.session.issuer?.api) {
        res.locals.session.issuer = {
            api: req.session.issuer.api as unknown as SessionIssuerResourceAPI
        }
    }
    // the events the hooks of this request record are attributed to the api key
    runWithEventContext({ created_by: res.locals.session.api.uuid }, () => next());
});

// public endpoints
router.use("/status", routeStatus);
router.use("/media", routeMedia);

router.get(
    "/:resource/status",
    function (req: HTTPRequest< { resource: string }>, res: HTTPResponse, next: NextFunction): HTTPResponse | void {
        if (!res.locals.restricted) {
            next();
            return;
        }
        if (!res.locals.session.api) {
            throw "can not find api data";
        }
        const { resource } = req.params;
        if (!res.locals.session.api.config.resource[resource]) {
            throw `unable to find resource ${resource} in api config`;
        }
        const { permission, active } =
            res.locals.session.api.config.resource[resource];
        return sendJson(res, 200, {
            status: "success",
            time: api.shared.getExecutionTime(res.locals.execution_start),
            data: {
                authorized: active,
                updated_at: res.locals.session.api.updated_at,
                permission: permission
            }
        });
    }
);

router.use(
    // matches both the resource collection root (e.g. /backup) and any nested path (e.g. /backup/:uuid)
    ["/:resource", "/:resource/{*path}"],
    async function (
        req: HTTPRequest<{ resource: string }>,
        res: HTTPResponse,
        next: NextFunction
    ): Promise<HTTPResponse | void> {
        if (!res.locals.restricted) {
            next();
            return;
        }
        try {
            if (!res.locals.session.api) {
                throw "can not find api data";
            }
            // evaluate wether the token was given the necessary permissions in the backend
            if (!res.locals.session.api.config.resource[req.params.resource]?.active) {
                // write a record to the database for statistics
                // await database.event.data.create("api", res.locals.session.api.uuid, "request_error-permission");
                throw new shared.status.Status(403, `permission to resource ${req.params.resource} denied`)
            }
            // write a record to the database for statistics
            // database.event.data.create("api", res.locals.session.api.uuid, "request");
            next();
        } catch (error) {
            // handling of global error
            return sendJson(res, error instanceof shared.status.Status ? error.code : 500, {
                status: "error",
                time: api.shared.getExecutionTime(res.locals.execution_start),
                error
            });
        }
    }
);

const limit = rateLimit({
    windowMs: config.api.rate_limit.default_window,
    limit: function (req: Request, res: Response): number {
        if (res.locals.member_access) {
            // a key acting for a member keeps its own limit
            return res.locals.session.api?.rate_limit ?? config.api.rate_limit.member_requests_per_window;
        }
        return (
            res.locals.session.api?.rate_limit ??
            config.api.rate_limit.default_requests_per_window
        );
    },
    // a member token counts on its own, everything else by the address it comes from, as before
    keyGenerator: function (req: Request, res: Response): string {
        return res.locals.member_access
            ? `member_token:${res.locals.member_access.token_uuid}`
            : ipKeyGenerator(req.ip ?? "");
    },
    message: function (req: HTTPRequest, res: HTTPResponse): string {
        return `you have reached your quota limit of ${res.locals.session.api?.rate_limit ?? config.api.rate_limit.default_requests_per_window} request per 60 seconds`;
    },
    handler: async function (req, res, next, options): Promise<HTTPResponse> {
        const message = typeof options.message === "function"
            ? await options.message(req, res)
            : options.message;
        return res
            .status(options.statusCode)
            .send(message) as HTTPResponse;
    },
    skip: function (req, res) {
        if (!req.ip) {
            return false;
        }
        return ["::1"].includes(req.ip);
    }
});

// initialize the connection object that will hold request information
router.use("/{*path}", function (req: HTTPRequest, res: HTTPResponse, next: NextFunction): void {
    // initialize the connection object for further access
    res.locals.connection =
        new route.context.ContextRequestInformationConnectionInit();
    next();
});

router.use(async function (req: HTTPRequest, res: HTTPResponse, next: NextFunction) {
    if (!res.locals.restricted) {
        next();
        return;
    }
    try {
        if (!res.locals.session.api) {
            throw "can not find api data";
        }
        // get the cached context for the session id of the request
        const cachedContext = core.cache.session.get(
            res.locals.session.api.uuid,
            "api"
        );
        // no context is cached yet, build the cache
        if (!cachedContext) {
            await route.context.getShared(res.locals, "api");
            await route.context.getApi(res.locals);
            // write the compiled context to the cache identified by the session id
            core.cache.session.set(
                res.locals.session.api.uuid,
                structuredClone(res.locals),
                "api"
            );
        } else {
            // res.locals needs to have priority in order to reflect request level information
            const { execution_start, connection } = res.locals;
            res.locals = cachedContext;
            res.locals.execution_start = execution_start as number;
            res.locals.connection = connection;
        }
        next();
    } catch (error) {
        return res.render("status", {
            error: new shared.status.Status(503)
        });
    }
});

router.use(limit);

// a member, or a key without admin rights, writes no markup of its own - see scripts/shared/sanitize.ts
router.use(function (req: HTTPRequest, res: HTTPResponse, next: NextFunction): void {
    const api = res.locals.session.api;
    if (res.locals.member_access || (api && !api.config?.access?.admin)) {
        return runUntrusted(() => next());
    }
    next();
});

router.use(["/:resource", "/:resource/{*path}"], async function(req: HTTPRequest<{}, {}, {}, { locale?: string }>, res: HTTPResponse, next: NextFunction) {
    try {
        if (req.query.locale && !locale.request.isLocaleSupported(req.query.locale)) {
            throw "locale is not supported"
        }
        next();
    } catch(error) {
        // handling of global error
        sendJson(res, 500, {
            status: "error",
            time: api.shared.getExecutionTime(res.locals.execution_start),
            error
        })
    }
})

// member tokens: the resource api under the member access rules - falls through to the extensions for anything else
router.use(routeMemberAccess);
// a member - with a member token or a key acting for one - reaches the resources through the member api above only,
// besides the endpoints of the extensions. the routes below are those of api keys
router.use(function (req: HTTPRequest, res: HTTPResponse, next: NextFunction): HTTPResponse | void {
    if (!res.locals.member_access || matchApiCustomEndpoint(req.method.toLowerCase() as HTTPMethod, req.path)) {
        next();
        return;
    }
    const segment = req.path.split("/").filter(Boolean).at(0) ?? "";
    return sendJson(res, 403, {
        status: "error",
        time: api.shared.getExecutionTime(res.locals.execution_start),
        error: `/api/${segment} is not open to a member - a member reaches what the member access rules open to them`,
        code: "member_scope"
    });
});
router.use("/backup", routeBackup);
router.use("/order", routeOrder);
router.use("/setting", routeSetting);
router.use("/theme", routeTheme);
// all other resources
router.use("/:resource", routeNative);
router.use("/:resource", routeResource);

router.use(
    bodyParser.json({ limit: config.app.body_limit }),
    async function (req: HTTPRequest, res: HTTPResponse, next: NextFunction): Promise<void> {
        try {
            // check if there is a matching custom api endpoint definition
            if (!matchApiCustomEndpoint(req.method.toLowerCase() as HTTPMethod, req.path)) {
                next();
                return;
            }
            await api.shared.registerExtensionData(req, res);
        } catch (error) {
            res.locals.status = error;
            next();
        }
    }
);

router.use(
    function (req: HTTPRequest, res: HTTPResponse, next: NextFunction): HTTPResponse {
        return sendJson(res, 403, {
            status: "error",
            time: api.shared.getExecutionTime(res.locals.execution_start),
            error: res.locals?.status ?? "no matching endpoint found"
        });
    }
);

export default router;
