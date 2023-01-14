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
const sessionContext = {};
const sessionExpress = {};
// --------------------------------------------------
// routes
// --------------------------------------------------
import pageRoute from "./page.js";
import postRoute from "./post.js";
import shareRoute from "./share.js";
import tagRoute from "./tag.js";

// --------------------------------------------------
// detect the appropriate locale and redirect, if necessary
// --------------------------------------------------
router.use("/*", async function(req, res, next) {
  // initialize the connection object for further access
  res.locals.connection = new route.context.ContextRequestInformationConnectionInit();
  const t0 = performance.now();
  res.locals.connection.request.locale = await locale.request.getCurrent(req, res);
  console.log(`locale.request.getCurrent took ${performance.now() - t0} ms`)
  next();
});

router.use("/*", async function(req, res, next) {
    if ("signin" in req.session === false && "guest" in req.session === false) {
        try {
            req.session.guest = {
                uuid: null
            }
            const guestUuid = shared.uuid.create();
            const guestData = await database.guest.data.getBySessionId(req.sessionID);
            if (guestData === null) {
               await database.guest.data.create(null, null, null, null, null, req.sessionID, guestUuid);
                req.session.guest.uuid = guestUuid;
            } else {
                req.session.guest.uuid = guestData.uuid
            }
        } catch(error) {
            console.log(`[routes/frontend/index] error: ${error}`)
        }
    }
    next();
})

// --------------------------------------------------
// data defined in res.locals is available in every route from here
// --------------------------------------------------
router.use(async function(req, res, next) {
    try {
        const t0 = performance.now();
        // get the cached context for the session id of the request
        let cachedContext = core.cache.session.get(req.sessionID);
        // no context is cached yet, build the cache
        if (cachedContext === null) {
            const contextToCache = {...res.locals};
            await route.context.getPublic(contextToCache, req, res);
            // only make the following data available when the member is signed in
            if (req.session.signin) {
            // --------------------
            // member
            // --------------------
            if (req.session.member) {
                // extend res.locals with the member specific context
                await route.context.getMember(req.session.member.uuid, contextToCache, req, {
                    file: {
                        path: "path" in req.query ? req.query.path : null
                    }
                })
            }
            // --------------------
            // advisor
            // --------------------
            if (req.session.advisor) {
                // extend res.locals with the advisor specific context
                await route.context.getAdvisor(req.session.advisor.uuid, contextToCache, req, {
                    file_path: "path" in req.query ? req.query.path : null
                    })
                }
            }
            // write the compiled context to the cache identified by the session id
            core.cache.session.set(req.sessionID, contextToCache);
            // if the cache was just built, write the content to the yet undefined variable to avoid an unncecessary fetching from the cache
            cachedContext = contextToCache;
            sessionContext[req.sessionID] = contextToCache;
            sessionExpress[req.sessionID] = {
                req: req,
                res: res
            }
        };
        const t1 = performance.now();
        // update the cache with request specific information
        await route.context.getRequestInformation(cachedContext, req, res);
        console.log(`request information provided after ${performance.now() - t1} ms`)
        res.locals = {...res.locals, ...cachedContext};
        console.log(`cache processing done after ${performance.now() - t0} ms`)
        next();
    } catch(error) {
        console.log(`error when creating cache for request: ${error}`)
        console.trace(error)
        res.render("status", {
            error: new shared.status.Create(503)
        })
    }
});

router.use("/:locale?/e/:extension_uuid", async function(req, res, next) {
    try {
        console.log("request for " + req.params.extension_uuid)
        const cacheExtension = core.cache.core.get("extension");
        if (cacheExtension === null) {
            throw "no extensions found"
        };
        const extensionIndex = cacheExtension.findIndex(function(item) {
            return item.uuid === req.params.extension_uuid
        });
        if (extensionIndex === -1) {
            throw "extension not found"
        };
        const extensionImport = await extension.get(cacheExtension[extensionIndex].code);
        console.log(extensionImport)
        const extensionContext = await extension.getContext(cacheExtension[extensionIndex].code)
        if ("router" in extensionImport === false) {
            throw "no router method defined"
        }
        res.locals = {...res.locals, ...extensionContext}
        extensionImport.router(req, res, next);
    } catch(error) {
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
router.use("/", pageRoute);

export default router;
export {sessionContext, sessionExpress};