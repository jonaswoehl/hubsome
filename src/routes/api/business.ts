import express, { type NextFunction } from "express";
import { getExecutionTime, sendResponse } from "@src/routes/api/shared.js";
const router = express.Router();
import hook from "@src/scripts/hook/index.js";
import type { HTTPRequest, HTTPResponse } from "@types";

router.get(
    "/get",
    async function (
        req: HTTPRequest,
        res: HTTPResponse,
        next: NextFunction
    ): Promise<HTTPResponse> {
        try {
            if (!res.locals.session.api) {
                throw "no api found in session";
            }
            // get the current timestamp for calculating the execution time
            const result = await hook["api/route/business/get"](
                res.locals.session.api,
                res.locals.session.api.uuid,
                req.query
            );
            // write a record to the database for statistics
            // database.event.data.create("api", res.locals.session.api.uuid, "request_success");
            // send the request result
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
    async function (
        req: HTTPRequest,
        res: HTTPResponse,
        next: NextFunction
    ): Promise<HTTPResponse> {
        try {
            if (!res.locals.session.api) {
                throw "no api found in session";
            }
            const result = await hook["api/route/business/list"](
                res.locals.session.api,
                res.locals.session.api.uuid,
                req.query
            );
            // send the request result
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

export default router;
