import express, { type NextFunction } from "express";
const router = express.Router();

import { sendResponse, sendJson } from "@src/routes/api/shared.js";
import hook from "@src/scripts/hook/index.js";
import type { HTTPRequest, HTTPResponse } from "@src/types/index.js";

router.get(
    "/access",
    (req: HTTPRequest, res: HTTPResponse, next: NextFunction): HTTPResponse => {
        try {
            if (!res.locals.session.api) {
                throw "no api found in session";
            }
            const data = hook["api/route/status/connection"](
                res.locals.session.api
            );
            return sendResponse(req, res, data);
        } catch (error) {
            return sendJson(res, 500, {
                status: "error",
                error
            });
        }
    }
);

router.get(
    "/system",
    async (
        req: HTTPRequest,
        res: HTTPResponse,
        next: NextFunction
    ): Promise<HTTPResponse> => {
        try {
            const data = await hook["api/route/status/system"]();
            return sendResponse(req, res, data);
        } catch (error) {
            return sendJson(res, 500, {
                status: "error",
                error
            });
        }
    }
);

export default router;
