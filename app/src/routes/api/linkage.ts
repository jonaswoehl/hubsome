import express, { type NextFunction } from "express";
import bodyParser from "body-parser";

const router = express.Router();

import { sendResponse, sendJson } from "@src/routes/api/shared.js";
import { initialize } from "@src/scripts/linkage/client.js";
import type { HTTPRequest, HTTPResponse } from "@types";
import * as config from "@src/config.js";

router.post(
    "/initialize",
    bodyParser.json({ limit: config.app.body_limit }),
    async (
        req: HTTPRequest,
        res: HTTPResponse,
        next: NextFunction
    ): Promise<HTTPResponse> => {
        try {
            // undefined for a request without a json body
            const { resource } = req.body ?? {};
            if (!resource) {
                throw "no resource provided";
            }
            if (Array.isArray(resource)) {
                for (const item of resource) {
                    await initialize(item);
                }
            } else {
                await initialize(resource);
            }
            return sendResponse(req, res, null);
        } catch (error) {
            return sendJson(res, 500, {
                status: "error",
                error
            });
        }
    }
);

export default router;
