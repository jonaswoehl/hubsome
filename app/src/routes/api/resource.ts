import express, { type NextFunction } from "express";
import bodyParser from "body-parser";

const router = express.Router({ mergeParams: true });

import { handleApi } from "@src/routes/api/shared.js";
import hook from "@src/scripts/hook/index.js";
import core from "@src/scripts/core/index.js";
import { assertApiFieldWritable, assertApiResourceAccess, assertMemberEmailKept, toApiItem, toWritable } from "@src/scripts/api/guard.js";
import { StatusError } from "@src/scripts/shared/status.js";
import type { API, HTTPRequest, HTTPResponse, Resource } from "@src/types/index.js";
import * as config from "@src/config.js";

/**
 * the endpoints of the custom resources: checked like the resources of hubsome - the permission of the action,
 * globally and on the resource, the items within the reach of the key, no field excluded from the api read or
 * written, no secret answered - and refused with the status of the error and its code (see `sendError`)
 */

type Params = { 
    resource: string; 
    uuid: string 
};

// only continue into this router if the first path segment matches a registered custom resource code
router.use((
    req: HTTPRequest<{ resource: string }>,
    res: HTTPResponse,
    next: NextFunction
): void => {
    const resourceMatch = core.cache.core
        .get<Resource>("resource")
        ?.find(function (item) {
            return item.code === req.params.resource;
        });
    if (!resourceMatch) {
        // skip the rest of the router entirely so the request falls through to the next middleware (custom api endpoint matching) in the parent route
        // a plain next() would only skip this one middleware and still let the routes below match the path structurally regardless of whether it's a real resource
        next("router");
        return;
    }
    next();
});

/**
 * throws a 404 unless the item is within the reach of the key - its entity scope, its filter query and, without
 * `access.unpublished`, what is published. one it does not reach is not found, as for the resources of hubsome
 */
async function assertReachable(apiData: API, resource: string, uuid: string): Promise<void> {
    const available = await hook["api/route/resource/list"](apiData, apiData.uuid, resource);
    if (!available?.includes(uuid)) {
        throw new StatusError(404, "not_found", `${resource} ${uuid} not found`);
    }
}

router.get("/", handleApi<Params>(async (apiData, req) => {
    assertApiResourceAccess(apiData, req.params.resource, "read");
    return await hook["api/route/resource/list"](apiData, apiData.uuid, req.params.resource);
}));

router.get("/:uuid", handleApi<Params>(async (apiData, req) => {
    assertApiResourceAccess(apiData, req.params.resource, "read");
    const item = await hook["api/route/resource/get"](apiData, apiData.uuid, req.params.resource, req.params.uuid);
    return toApiItem(apiData, req.params.resource, item);
}));

router.post("/", bodyParser.json({ limit: config.app.body_limit }), handleApi<Params>(async (apiData, req) => {
    assertApiResourceAccess(apiData, req.params.resource, "create");
    const body = toWritable(req.body);
    assertApiFieldWritable(req.params.resource, body);
    const created = await hook["api/route/resource/create"](apiData, apiData.uuid, req.params.resource, body);
    return toApiItem(apiData, req.params.resource, created);
}));

router.patch("/:uuid", bodyParser.json({ limit: config.app.body_limit }), handleApi<Params>(async (apiData, req) => {
    const { resource, uuid } = req.params;
    assertApiResourceAccess(apiData, resource, "update");
    await assertReachable(apiData, resource, uuid);
    const { uuid: _uuid, ...patch } = toWritable(req.body ?? {});
    assertMemberEmailKept(apiData, resource, uuid, patch);
    assertApiFieldWritable(resource, patch);
    const updated = await hook["shared/patch"](uuid, resource, patch, { updated_by: apiData.uuid });
    return toApiItem(apiData, resource, updated);
}));

router.delete("/:uuid", handleApi<Params>(async (apiData, req) => {
    assertApiResourceAccess(apiData, req.params.resource, "delete");
    await hook["api/route/resource/delete"](apiData, apiData.uuid, req.params.resource, req.params.uuid);
    return null;
}));

export default router;
