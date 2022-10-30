// --------------------------------------------------
// node modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
import path from "path";
import fs from "fs";
import NodeCache from "node-cache";
const cache = new NodeCache();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";
import * as shared from "../../scripts/shared/index.js";
import * as config from "../../config.js";
import * as file from "../../scripts/file/index.js";
import * as route from "../../scripts/route/index.js";
import * as locale from "../../scripts/locale/index.js";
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
  res.locals.connection.request.locale = await locale.request.getCurrent(req, res);
  next();
});

// --------------------------------------------------
// data defined in res.locals is available in every route from here
// --------------------------------------------------
router.use(async function(req, res, next) {
  // get the cached context for the session id of the request
  let cachedContext = cache.get(req.sessionID);
  // no context is cached yet, build the cache
  if (cachedContext === undefined) {
    let contextToCache = {...res.locals};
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
    cache.set(req.sessionID, contextToCache);
    // if the cache was just built, write the content to the yet undefined variable to avoid an unncecessary fetching from the cache
    cachedContext = {...contextToCache};
    sessionContext[req.sessionID] = {...contextToCache};
    sessionExpress[req.sessionID] = {
      req: req,
      res: res
    }
  };
  // update the cache with request specific information
  await route.context.getRequestInformation(cachedContext, req);
  // make the cached data available for the upcoming routes
  res.locals = {...cachedContext, ...res.locals};
  next();
});

// --------------------------------------------------
// handling of functional routes
// --------------------------------------------------
router.use("/*/share", shareRoute);
router.use("/post", postRoute);
router.use("/tag", tagRoute);
router.use("/", pageRoute);

export default router;
export {cache, sessionContext, sessionExpress};