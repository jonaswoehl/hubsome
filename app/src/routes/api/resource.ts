import express, { type NextFunction } from "express";
import bodyParser from "body-parser";

const router = express.Router({ mergeParams: true });

import { getExecutionTime, sendResponse, sendJson } from "@src/routes/api/shared.js";
import hook from "@src/scripts/hook/index.js";
import core from "@src/scripts/core/index.js";
import { assertMemberEmailKept } from "@src/scripts/api/guard.js";
import type { HTTPRequest, HTTPResponse, Resource } from "@src/types/index.js";
import * as config from "@src/config.js";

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

router.get(
    "/",
    async (
        req: HTTPRequest<{ resource: string }>,
        res: HTTPResponse
    ): Promise<HTTPResponse> => {
        try {
            if (!res.locals.session.api) {
                throw "no api found in session";
            }
            const result = await hook["api/route/resource/list"](
                res.locals.session.api,
                res.locals.session.api.uuid,
                req.params.resource
            );
            return sendResponse(req, res, result);
        } catch (error) {
            return sendJson(res, 500, {
                status: "error",
                time: getExecutionTime(res.locals.execution_start),
                error
            });
        }
    }
);

router.get(
    "/:uuid",
    async (
        req: HTTPRequest<{ resource: string; uuid: string }>,
        res: HTTPResponse
    ): Promise<HTTPResponse> => {
        try {
            if (!res.locals.session.api) {
                throw "no api found in session";
            }
            const result = await hook["api/route/resource/get"](
                res.locals.session.api,
                res.locals.session.api.uuid,
                req.params.resource,
                req.params.uuid
            );
            return sendResponse(req, res, result);
        } catch (error) {
            return sendJson(res, 500, {
                status: "error",
                time: getExecutionTime(res.locals.execution_start),
                error
            });
        }
    }
);

router.post(
    "/",
    bodyParser.json({ limit: config.app.body_limit }),
    async (
        req: HTTPRequest<{ resource: string }>,
        res: HTTPResponse
    ): Promise<HTTPResponse> => {
        try {
            if (!res.locals.session.api) {
                throw "no api found in session";
            }
            const result = await hook["api/route/resource/create"](
                res.locals.session.api,
                res.locals.session.api.uuid,
                req.params.resource,
                req.body
            );
            return sendResponse(req, res, result);
        } catch (error) {
            return sendJson(res, 500, {
                status: "error",
                time: getExecutionTime(res.locals.execution_start),
                error
            });
        }
    }
);

router.patch(
    "/:uuid",
    bodyParser.json({ limit: config.app.body_limit }),
    async (
        req: HTTPRequest<{ resource: string; uuid: string }>,
        res: HTTPResponse
    ): Promise<HTTPResponse> => {
        try {
            const apiData = res.locals.session.api;
            if (!apiData) {
                throw "no api found in session";
            }
            if (!apiData.config.resource[req.params.resource]?.permission.update) {
                throw `permission for action 'update' on resource '${req.params.resource}' not found`;
            }
            const available = await hook["api/route/resource/list"](apiData, apiData.uuid, req.params.resource);
            if (!available?.includes(req.params.uuid)) {
                throw `access to resource with uuid ${req.params.uuid} denied`;
            }
            const { uuid: _uuid, ...patch } = (req.body ?? {}) as Record<string, unknown>;
            assertMemberEmailKept(apiData, req.params.resource, req.params.uuid, patch);
            const result = await hook["shared/patch"](req.params.uuid, req.params.resource, patch, { updated_by: apiData.uuid });
            return sendResponse(req, res, hook["utility/filter-internal-property"](result, apiData, { resource: req.params.resource }));
        } catch (error) {
            return sendJson(res, 500, {
                status: "error",
                time: getExecutionTime(res.locals.execution_start),
                error
            });
        }
    }
);

router.delete(
    "/:uuid",
    async (
        req: HTTPRequest<{ resource: string; uuid: string }>,
        res: HTTPResponse
    ): Promise<HTTPResponse> => {
        try {
            if (!res.locals.session.api) {
                throw "no api found in session";
            }
            await hook["api/route/resource/delete"](
                res.locals.session.api,
                res.locals.session.api.uuid,
                req.params.resource,
                req.params.uuid
            );
            return sendResponse(req, res, null);
        } catch (error) {
            return sendJson(res, 500, {
                status: "error",
                time: getExecutionTime(res.locals.execution_start),
                error
            });
        }
    }
);

export default router;
