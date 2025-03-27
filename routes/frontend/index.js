// --------------------------------------------------
// node modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as route from "../../scripts/route/index.js";
import * as locale from "../../scripts/locale/index.js";
import * as core from "../../scripts/core/index.js";
import * as shared from "../../scripts/shared/index.js";
import * as database from "../../scripts/database/index.js";
import * as extension from "../../scripts/extension/index.js";
import * as session from "../../scripts/session/index.js";
const sessionContext = {};
const sessionExpress = {};
// --------------------------------------------------
// routes
// --------------------------------------------------
import siteRoute from "./site.js";
import shareRoute from "./share.js";
import sitemapRoute from "./sitemap.js";
import robotsRoute from "./robots.js";

router.use("/favicon.ico", function (req, res, next) {
    return res.status(404);
});

router.use("/sitemap.xml", sitemapRoute);

router.use("/robots.txt", robotsRoute);

// initialize the connection object that will hold request information
router.use("/*", function (req, res, next) {
    // initialize the connection object for further access
    res.locals.connection =
        new route.context.ContextRequestInformationConnectionInit(req);
    next();
});

router.use(async function (req, res, next) {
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
router.use(function (req, res, next) {
    session.registry.register(
        req.sessionID,
        req.session.issuer.frontend.resource,
        req.session.issuer.frontend.uuid
    );
    next();
});

// detect the appropriate locale and redirect, if necessary
router.use("/*", async function (req, res, next) {
    // initialize the connection object for further access
    const returnedLocale = locale.request.getCurrent(req, res);
    if (typeof returnedLocale !== "string") {
        return;
    }
    res.locals.connection.request.locale = returnedLocale;
    next();
});

// --------------------------------------------------
// data defined in res.locals is available in every route from here
// --------------------------------------------------
router.use(async function (req, res, next) {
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
            await route.context.getFrontendPublic(res.locals, res);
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
                if (req.session.advisor) {
                    await route.context.getAdvisor(
                        req.session.advisor.uuid,
                        res.locals,
                        {
                            locale: res.locals.connection.request.locale
                        }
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
        if (req.session.issuer.frontend) {
            res.locals.session.issuer.frontend = {
                ...req.session.issuer.frontend,
                ...res.locals.session[req.session.issuer.frontend.resource]
            };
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

router.use("/:locale?/e/:extension_uuid", async function (req, res, next) {
    try {
        const cacheExtension = core.cache.core.get("extension");
        if (cacheExtension === null) {
            throw "no extensions found";
        }
        const extensionIndex = cacheExtension.findIndex(function (item) {
            return item.uuid === req.params.extension_uuid;
        });
        if (extensionIndex === -1) {
            throw "extension not found";
        }
        const extensionImport = await extension.get(
            cacheExtension[extensionIndex].code
        );
        const extensionContext = await core.context.extension.get(
            cacheExtension[extensionIndex].code,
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
});

// --------------------------------------------------
// handling of functional routes
// --------------------------------------------------
router.use("/*/share", shareRoute);
router.use("/", siteRoute);

export default router;
export { sessionContext, sessionExpress };
