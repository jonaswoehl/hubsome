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
import { clearSocketSessionListener, unregisterSessionSocket } from "../../scripts/socket/connection.js";
const sessionContext = {};
const sessionExpress = {};
// --------------------------------------------------
// routes
// --------------------------------------------------
import siteRoute from "./site.js";
import postRoute from "./post.js";
import shareRoute from "./share.js";
import tagRoute from "./tag.js";

router.use("/favicon.ico", function (req, res, next) {
    return res.status(404)
});

router.use(function (req, res, next) {
    // clear all listener reference to prevent unnecessary memory usage, since the uuids are invalid after re-rendering
    unregisterSessionSocket(req.sessionID, "frontend");
    clearSocketSessionListener(req.sessionID, "frontend");
    next();
});

// initialize the connection object that will hold request information
router.use("/*", function (req, res, next) {
    // initialize the connection object for further access
    res.locals.connection = new route.context.ContextRequestInformationConnectionInit();
    next();
});

router.use(async function (req, res, next) {
    if (!req.session.signin?.frontend && !req.session.guest) {
        const guestData = await database.guest.data.getBySessionId(req.sessionID);
        const guestUuid = guestData ? guestData.uuid : shared.uuid.create();
        if (guestData === null) {
            await database.guest.data.create(null, null, null, null, null, req.sessionID, guestUuid);
        };
        await session.registry.registerIssuer(req, "guest", guestUuid);
    };
    next();
});

// update the object based session registry store based on the database based session store
router.use(function (req, res, next) {
    session.registry.register(req.sessionID, req.session.issuer.frontend.resource, req.session.issuer.frontend.uuid);
    next();
})

// --------------------------------------------------
// data defined in res.locals is available in every route from here
// --------------------------------------------------
router.use(async function (req, res, next) {
    try {
        const t0 = performance.now();
        // get the cached context for the session id of the request
        let cachedContext = core.cache.session.get(req.sessionID);
        console.log(`received data from cache after ${performance.now() - t0} ms`)
        // no context is cached yet, build the cache
        if (!cachedContext) {
            await route.context.getFrontendPublic(res.locals, req, res);
            await route.context.getShared(res.locals, req, res);
            // only make the following data available when the member is signed in
            if (req.session.signin) {
                // --------------------
                // member
                // --------------------
                if (req.session.member) {
                    // extend res.locals with the member specific context
                    await route.context.getMember(req.session.member.uuid, res.locals);
                }
                // --------------------
                // advisor
                // --------------------
                if (req.session.advisor) {
                    // extend res.locals with the advisor specific context
                    await route.context.getAdvisor(req.session.advisor.uuid, res.locals)
                }
            }
            // write the compiled context to the cache identified by the session id
            core.cache.session.set(req.sessionID, structuredClone(res.locals));
            sessionContext[req.sessionID] = res.locals;
            sessionExpress[req.sessionID] = {
                req: req,
                res: res
            }
        } else {
            const t0 = performance.now();
            // res.locals needs to have priority in order to reflect request level information, e.g. locale
            res.locals = {
                ...cachedContext,
                connection: {
                    ...res.locals.connection
                }
            };
            console.log(`res locals compiled from cache after ${performance.now() - t0} ms`)
        };
        // remove temporary listener data
        if (res.locals._tmp) {
            delete res.locals._tmp;
        }
        // update the cache with request specific information
        await route.context.getRequestInformation(res.locals, req, res);
        if (req.session.issuer.frontend) {
            res.locals.session.issuer.frontend = {
                ...res.locals.session.issuer.frontend,
                ...res.locals.session[req.session.issuer.frontend.resource]
            }
        }
        next();
    } catch (error) {
        console.log(`error when creating cache for request: ${error}`)
        console.trace(error)
        res.render("status", {
            error: new shared.status.Status(503)
        })
    }
});

// detect the appropriate locale and redirect, if necessary
router.use("/*", async function (req, res, next) {
    // initialize the connection object for further access
    res.locals.connection.request.locale = await locale.request.getCurrent(req, res);
    next();
});

router.use("/:locale?/e/:extension_uuid", async function (req, res, next) {
    try {
        console.log("request for " + req.params.extension_uuid)
        const cacheExtension = core.cache.core.get("extension");
        if (cacheExtension === null) {
            throw "no extensions found"
        };
        const extensionIndex = cacheExtension.findIndex(function (item) {
            return item.uuid === req.params.extension_uuid
        });
        if (extensionIndex === -1) {
            throw "extension not found"
        };
        const extensionImport = await extension.get(cacheExtension[extensionIndex].code);
        console.log(extensionImport)
        const extensionContext = await core.context.extension.get(cacheExtension[extensionIndex].code, res.locals.session.id)
        if ("router" in extensionImport === false) {
            throw "no router method defined"
        }
        res.locals = Object.assign(res.locals, extensionContext);
        extensionImport.router(req, res, next);
    } catch (error) {
        console.log(error)
        res.status(500).send(error)
    }
})




// --------------------------------------------------
// handling of functional routes
// --------------------------------------------------
router.use("/*/share", shareRoute);
router.use("/post", postRoute);
router.use("/tag", tagRoute);
router.use("/", siteRoute);

export default router;
export { sessionContext, sessionExpress };