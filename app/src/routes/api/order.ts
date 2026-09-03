import express, { type NextFunction } from "express";
import bodyParser from "body-parser";

const router = express.Router();

import { getExecutionTime, sendResponse } from "@src/routes/api/shared.js";
import hook from "@src/scripts/hook/index.js";
import type { HTTPRequest, HTTPResponse } from "@src/types/index.js";

router.post(
    "/",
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
            const orderData = await hook["api/route/order/create"](
                res.locals.session.api,
                res.locals.session.api.uuid,
                req.body
            );
            return sendResponse(req, res, orderData);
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
