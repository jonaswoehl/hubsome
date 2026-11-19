import express from "express";
import bodyParser from "body-parser";

import hook from "@src/scripts/hook/index.js";
import { handleApi, sendError } from "./shared.js";
import { StatusError } from "@src/scripts/shared/status.js";
import type { HTTPRequest, HTTPResponse } from "@src/types/index.js";
import type { NextFunction } from "express";
import * as config from "@src/config.js";

/**
 * the backups of the instance - a backup is made and served, not changed
 *
 * - `GET /` the uuids
 * - `GET /:uuid` one backup
 * - `POST /` makes one (`{ name }`, optional)
 * - `DELETE /:uuid`
 */
const router = express.Router();

// as backups hold sensitive data, they are only allowed for apis with admin rights
router.use(function (req: HTTPRequest, res: HTTPResponse, next: NextFunction) {
    if (res.locals.session.api && !res.locals.session.api.config?.access?.admin) {
        return sendError(res, new StatusError(403, "admin_required", "backups are open to api keys with admin rights only"));
    }
    next();
});

router.get("/", handleApi(apiData => hook["api/route/backup/list"](apiData, apiData.uuid)));

router.get("/:uuid", handleApi<{ uuid: string }>((apiData, req) => hook["api/route/backup/get"](apiData, apiData.uuid, req.params.uuid)));

// the body is undefined for a request without json (express 5) - handed to the hook as null
router.post("/", bodyParser.json({ limit: config.app.body_limit }), handleApi((apiData, req) => hook["api/route/backup/create"](apiData, apiData.uuid, req.body ?? null)));

router.delete("/:uuid", handleApi<{ uuid: string }>(async (apiData, req) => {
    await hook["api/route/backup/delete"](apiData, apiData.uuid, req.params.uuid);
    return null;
}));

export default router;
