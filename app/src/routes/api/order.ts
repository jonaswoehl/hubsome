import express, { type NextFunction } from "express";
import bodyParser from "body-parser";

const router = express.Router();

import { sendResponse } from "@src/routes/api/shared.js";
import hook from "@src/scripts/hook/index.js";
import type { HTTPRequest, HTTPResponse } from "@src/types/index.js";

router.post(
    "/create",
    bodyParser.json(),
    async function (
        req: HTTPRequest,
        res: HTTPResponse,
        next: NextFunction
    ): Promise<HTTPResponse> {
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
            return res.status(500);
        }
    }
);

export default router;
