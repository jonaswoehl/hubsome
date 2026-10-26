import express, { type NextFunction } from "express";
import bodyParser from "body-parser";

const router = express.Router();

import { sendResponse } from "@src/routes/api/shared.js";
import { initialize } from "@src/scripts/linkage/client.js";
import type { HTTPRequest, HTTPResponse } from "@types";

router.post(
    "/initialize",
    bodyParser.json(),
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
            return res.status(500).json({
                status: "error",
                error
            });
        }
    }
);

export default router;
