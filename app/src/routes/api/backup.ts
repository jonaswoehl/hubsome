import express, { type NextFunction } from "express";
import bodyParser from "body-parser";

const router = express.Router();

import { getExecutionTime, sendResponse } from "@src/routes/api/shared.js";
import hook from "@src/scripts/hook/index.js";
import type { HTTPRequest, HTTPResponse } from "@src/types/index.js";

router.get(
    "/",
    async (
        req: HTTPRequest,
        res: HTTPResponse,
        next: NextFunction
    ): Promise<HTTPResponse> => {
        try {
            if (!res.locals.session.api) {
                throw "no api found in session";
            }
            const result = await hook["api/route/backup/list"](
                res.locals.session.api,
                res.locals.session.api.uuid
            );
            return sendResponse(req, res, result);
        } catch (error) {
            return res.status(500).json({
                status: "error",
                time: getExecutionTime(res.locals.execution_start),
                error: error
            });
        }
    }
);

router.get(
    "/:uuid",
    async (
        req: HTTPRequest<{ uuid: string }>,
        res: HTTPResponse,
        next: NextFunction
    ): Promise<HTTPResponse> => {
        try {
            if (!res.locals.session.api) {
                throw "no api found in session";
            }
            const result = await hook["api/route/backup/get"](
                res.locals.session.api,
                res.locals.session.api.uuid,
                req.params.uuid
            );
            return sendResponse(req, res, result);
        } catch (error) {
            return res.status(500).json({
                status: "error",
                time: getExecutionTime(res.locals.execution_start),
                error: error
            });
        }
    }
);

router.post(
    "/",
    bodyParser.json(),
    async (
        // undefined for a request without a json body (express 5) - handed to the hook as null
        req: HTTPRequest<{}, any, Record<string, any> | undefined>,
        res: HTTPResponse,
        next: NextFunction
    ): Promise<HTTPResponse> => {
        try {
            if (!res.locals.session.api) {
                throw "no api found in session";
            }
            const result = await hook["api/route/backup/create"](
                res.locals.session.api,
                res.locals.session.api.uuid,
                req.body ?? null
            );
            return sendResponse(req, res, result);
        } catch (error) {
            return res.status(500).json({
                status: "error",
                time: getExecutionTime(res.locals.execution_start),
                error: error
            });
        }
    }
);

router.delete(
    "/:uuid",
    async (
        req: HTTPRequest<{ uuid: string }>,
        res: HTTPResponse,
        next: NextFunction
    ): Promise<HTTPResponse> => {
        try {
            if (!res.locals.session.api) {
                throw "no api found in session";
            }
            await hook["api/route/backup/delete"](
                res.locals.session.api,
                res.locals.session.api.uuid,
                req.params.uuid
            );
            return sendResponse(req, res, null);
        } catch (error) {
            return res.status(500).json({
                status: "error",
                time: getExecutionTime(res.locals.execution_start),
                error: error
            });
        }
    }
);

export default router;
