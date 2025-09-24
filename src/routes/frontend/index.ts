import type {
    Extension,
    HTTPRequest,
    HTTPResponse,
    SessionIssuer,
    SessionIssuerFrontend,
    SessionIssuerResourceFrontend
} from "@types";

import express, { type NextFunction } from "express";
const router = express.Router();

import route from "@src/scripts/route/index.js";
import locale from "@src/scripts/locale/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";
import database from "@src/scripts/database/index.js";
import * as extension from "@src/scripts/extension/index.js";
import session from "@src/scripts/session/index.js";
import siteRoute from "@src/routes/frontend/site.js";
import shareRoute from "@src/routes/frontend/share.js";
import sitemapRoute from "@src/routes/frontend/sitemap.js";
import robotsRoute from "@src/routes/frontend/robots.js";

export const sessionContext = {};
export const sessionExpress = {};

export let requestsPerMinute = 0;
let lastMinute = Math.floor(Date.now() / 60000);

router.use(function (req: HTTPRequest, res: HTTPResponse, next) {
    const currentMinute = Math.floor(Date.now() / 60000);
    if (currentMinute > lastMinute) {
        requestsPerMinute = 0;
        lastMinute = currentMinute;
    }
    requestsPerMinute++;
    next();
});

router.use(
    "/favicon.ico",
    function (req: HTTPRequest, res: HTTPResponse, next: NextFunction) {
        return res.status(404);
    }
);

router.use("/sitemap.xml", sitemapRoute);

router.use("/robots.txt", robotsRoute);

// initialize the connection object that will hold request information
router.use(
    "/*",
    function (req: HTTPRequest, res: HTTPResponse, next: NextFunction) {
        // initialize the connection object for further access
        res.locals.connection =
            new route.context.ContextRequestInformationConnectionInit(req);
        next();
    }
);

router.use(async function (req: HTTPRequest, res: HTTPResponse, next) {
    if (!req.session.signin?.frontend && !req.session.guest) {
        const guestData = await database.guest.data.getBySessionId(
            req.sessionID
        );
        const guestUuid = guestData?.uuid ?? shared.uuid.create();
        if (!guestData) {
            await database.guest.data.create({
                uuid: guestUuid,
                session_id: req.sessionID
            });
        }
        await session.registry.registerIssuer(
            req.session,
            "guest",
            guestUuid,
            "frontend"
        );
    }
    next();
});

// update the object based session registry store based on the database based session store
router.use(function (req: HTTPRequest, res: HTTPResponse, next) {
    if (!req.session.issuer?.frontend?.uuid) {
        throw "can not determine frontend session issuer";
    }
    session.registry.register(
        req.sessionID,
        req.session.issuer.frontend.resource,
        req.session.issuer.frontend.uuid
    );
    next();
});

// detect the appropriate locale and redirect, if necessary
router.use(
    "/*",
    async function (req: HTTPRequest, res: HTTPResponse, next: NextFunction) {
        // initialize the connection object for further access
        const returnedLocale = locale.request.getCurrent(req, res);
        if (typeof returnedLocale !== "string") {
            return;
        }
        res.locals.connection.request.locale = returnedLocale;
        next();
    }
);

// --------------------------------------------------
// data defined in res.locals is available in every route from here
// --------------------------------------------------
router.use(async function (req: HTTPRequest, res: HTTPResponse, next) {
    try {
        const { connection } = res.locals;
        // get the cached context for the session id of the request
        const contextCached = core.cache.session.get(
            req.sessionID,
            "frontend",
            false
        );
        // no context is cached yet, build the cache
        if (!contextCached || contextCached._clear) {
            await route.context.getFrontendPublic(res.locals);
            await route.context.getShared(res.locals, null, {
                locale: res.locals.connection.request.locale
            });
            // only make the following data available when the member is signed in
            if (req.session.signin) {
                if (req.session.member) {
                    await route.context.getMember(
                        req.session.member.uuid,
                        res.locals
                    );
                }
            }
            // write the compiled context to the cache identified by the session id
            core.cache.session.set(req.sessionID, res.locals, "frontend");
        } else {
            // res.locals needs to have priority in order to reflect request level information, e.g. locale
            contextCached.connection = res.locals.connection;
            res.locals = contextCached;
        }
        // remove temporary listener data
        if (res.locals._tmp) {
            delete res.locals._tmp;
        }
        // update the cache with request specific information
        await route.context.getRequestInformation(res.locals, req, res);
        if (req.session.issuer?.frontend && res.locals.session.issuer) {
            res.locals.session.issuer.frontend = req.session.issuer
                .frontend as unknown as SessionIssuerResourceFrontend;
            // res.locals.session.issuer.frontend = core.cache.core.getResourceByKey(req.session.issuer.frontend.resource, "uuid", req.session.issuer.frontend.uuid);
        }
        res.locals.connection = connection;
        next();
    } catch (error) {
        console.trace(error);
        res.render("status", {
            error: new shared.status.Status(503)
        });
    }
});

router.use(
    "/:locale?/e/:extension_uuid",
    async function (req: HTTPRequest, res: HTTPResponse, next: NextFunction) {
        try {
            const cacheExtension = core.cache.core.get<Extension>("extension");
            if (cacheExtension === null) {
                throw "no extensions found";
            }
            const extension =
                core.cache.core
                    .get<Extension>("extension")
                    ?.find(function (item) {
                        return item.uuid === req.params.extension_uuid;
                    }) ?? null;
            if (!extension) {
                throw "extension not found";
            }
            const extensionImport = await extension.get(extension.code);
            const extensionContext = await core.context.extension.get(
                extension.code,
                res.locals.session.id
            );
            if (!extensionImport.router) {
                throw "no router method defined";
            }
            res.locals._extension = {
                utility: extensionContext
            };
            extensionImport.router(req, res, next);
        } catch (error) {
            res.status(500).send(error);
        }
    }
);

// handling of functional routes
router.use("/*/share", shareRoute);
router.use("/", siteRoute);

export default router;
