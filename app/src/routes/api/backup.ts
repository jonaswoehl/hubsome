import express, { type NextFunction } from "express";
import bodyParser from "body-parser";

const router = express.Router();

import { getExecutionTime, sendResponse } from "@src/routes/api/shared.js";
import hook from "@src/scripts/hook/index.js";
import type { HTTPRequest, HTTPResponse } from "@src/types/index.js";

router.get(
    "/get",
    async (
        req: HTTPRequest,
        res: HTTPResponse,
        next: NextFunction
    ): Promise<HTTPResponse> => {
        try {
            if (!res.locals.session.api) {
                throw "no api found in session";
            }
            const { uuid } = req.query;
            if (!uuid) throw "missing uuid"
            const result = await hook["api/route/backup/get"](
                res.locals.session.api,
                res.locals.session.api.uuid,
                uuid.toString()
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
    "/list",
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

router.post(
    "/create",
    bodyParser.json(),
    async (
        req: HTTPRequest,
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
                req.body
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
    "/delete",
    async (
        req: HTTPRequest,
        res: HTTPResponse,
        next: NextFunction
    ): Promise<HTTPResponse> => {
        try {
            if (!res.locals.session.api) {
                throw "no api found in session";
            }
            const { uuid } = req.query;
            if (!uuid) throw "missing uuid"
            await hook["api/route/backup/delete"](
                res.locals.session.api,
                res.locals.session.api.uuid,
                uuid.toString()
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
