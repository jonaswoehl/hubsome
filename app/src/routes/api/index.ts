import express, {
    type NextFunction,
    type Request,
    type Response
} from "express";
import rateLimit from "express-rate-limit";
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

import routeArticle from "./article.js";
import routeBackup from "./backup.js";
import routeStatus from "./status.js";
import routeHealth from "./health.js";
import routeOrder from "./order.js";
import routeResource from "./resource.js";
import routeLinkage from "./linkage.js";
import routeMedia from "./media.js";

import { matchApiCustomEndpoint } from "@src/scripts/theme/active.js";

import { registerIssuer, register } from "@src/scripts/session/registry.js";
import type {
    ClientUUID,
    HTTPMethod,
    HTTPRequest,
    HTTPResponse,
    SessionIssuerResourceAPI
} from "@src/types/index.js";
import { sessionClient } from "@src/scripts/socket/connection.js";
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
                    if (
                        !setting.core.linkage.server?.some(function (item) {
                            return item.token === token;
                        })
                    ) {
                        throw new shared.status.Status(
                            403,
                            "no linkage api found for token"
                        );
                    }
                    break;
                default:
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
            next();
        } catch (error) {
            // handling of global error
            return res.status(error instanceof shared.status.Status ? error.code : 500).json({
                status: "error",
                time: api.shared.getExecutionTime(res.locals.execution_start),
                error
            });
        }
    }
);

router.use(function (req: HTTPRequest, res: HTTPResponse, next: NextFunction): void {
    const regexList = /LIST\((.*)\)/;
    for (const key in req.query) {
        const list = req.query[key]?.toString().match(regexList)?.at(1);
        if (!list) {
            continue;
        }
        req.query[key] = list.split(",");
    }
    next();
});

router.use("/linkage", routeLinkage);

// from here on only api issuers and caching are actived
router.use(async function (
    req: HTTPRequest,
    res: HTTPResponse,
    next
): Promise<void> {
    if (!res.locals.restricted) {
        next();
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
    next();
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
        return res.status(200).json({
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
    ["/:resource", "/:resource/*"],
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
            return res.status(error instanceof shared.status.Status ? error.code : 500).json({
                status: "error",
                time: api.shared.getExecutionTime(res.locals.execution_start),
                error
            });
        }
    }
);

const limit = rateLimit({
    windowMs: config.api.rate_limit.default_window,
    max: function (req: Request, res: Response): number {
        return (
            res.locals.session.api?.rate_limit ??
            config.api.rate_limit.default_requests_per_window
        );
    },
    message: function (req: HTTPRequest, res: HTTPResponse): string {
        return `you have reached your quota limit of ${res.locals.session.api?.rate_limit ?? config.api.rate_limit.default_requests_per_window} request per 60 seconds`;
    },
    handler: function (req, res, next, options): HTTPResponse {
        return res
            .status(options.statusCode)
            .send(options.message) as HTTPResponse;
    },
    skip: function (req, res) {
        if (!req.ip) {
            return false;
        }
        return ["::1"].includes(req.ip);
    }
});

// initialize the connection object that will hold request information
router.use("/*", function (req: HTTPRequest, res: HTTPResponse, next: NextFunction): void {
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

router.use(["/:resource", "/:resource/*"], async function(req: HTTPRequest<{}, {}, {}, { locale?: string }>, res, next) {
    try {
        if (req.query.locale && !locale.request.isLocaleSupported(req.query.locale)) {
            throw "locale is not supported"
        }
        next();
    } catch(error) {
        // handling of global error
        res.status(500).json({
            status: "error",
            time: api.shared.getExecutionTime(res.locals.execution_start),
            error
        })
    }
})

router.use("/article", routeArticle);
router.use("/backup", routeBackup);
router.use("/order", routeOrder);
router.use("/:resource", routeResource);

router.use(
    bodyParser.json({ limit: "50mb" }),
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
        return res.status(403).json({
            status: "error",
            time: api.shared.getExecutionTime(res.locals.execution_start),
            error: res.locals?.status ?? "no matching endpoint found"
        });
    }
);

export default router;
