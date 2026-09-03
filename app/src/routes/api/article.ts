import express, { type NextFunction } from "express";
const router = express.Router();

import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";

import { getExecutionTime, sendResponse } from "./shared.js";
import { removeCircularReferences } from "@src/scripts/shared/filter.js";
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
            const result = await hook["api/route/article/list"](
                res.locals.session.api,
                res.locals.session.api.uuid,
                req.query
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
    "/:identifier",
    async (
        req: HTTPRequest<{ identifier: string }>,
        res: HTTPResponse,
        next: NextFunction
    ): Promise<HTTPResponse> => {
        try {
            if (!res.locals.session.api) {
                throw "no api found in session";
            }
            const { identifier } = req.params;
            // the path identifier can be either a uuid or a reference_number,
            // the underlying hook resolves either as long as one is provided
            const query = {
                ...req.query,
                ...(shared.uuid.verify(identifier)
                    ? { uuid: identifier }
                    : { reference_number: identifier })
            };
            const result = await hook["api/route/article/get"](
                res.locals.session.api,
                res.locals.session.api?.uuid,
                query
            );
            const safe = removeCircularReferences(result);
            return sendResponse(req, res, safe);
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
