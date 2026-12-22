import express, { type NextFunction } from "express";
import bodyParser from "body-parser";

const router = express.Router();

import { sendResponse, sendError } from "@src/routes/api/shared.js";
import { initialize } from "@src/scripts/linkage/client.js";
import { StatusError } from "@src/scripts/shared/status.js";
import type { HTTPRequest, HTTPResponse } from "@types";
import * as config from "@src/config.js";

/**
 * the resources the provider instance asks to reload: `{ resource }` with one code or a list of them
 */
export function toLinkageResource(body: unknown): string[] {
    // undefined for a request without a json body
    const resource = (body as { resource?: unknown } | undefined)?.resource;
    if (resource === undefined || resource === null || resource === "") {
        throw new StatusError(422, "resource_missing", "no resource provided");
    }
    const list = Array.isArray(resource) ? resource : [resource];
    if (list.length === 0 || list.some(item => typeof item !== "string" || item === "")) {
        throw new StatusError(422, "invalid_body", "resource must be the code of a resource or a list of them");
    }
    return list;
}

/**
 * the linkage is checked before (the bearer is the token of a linkage, not an api key) - so no `handleApi` here
 */
router.post(
    "/initialize",
    bodyParser.json({ limit: config.app.body_limit }),
    async (
        req: HTTPRequest,
        res: HTTPResponse,
        next: NextFunction
    ): Promise<HTTPResponse> => {
        try {
            for (const item of toLinkageResource(req.body)) {
                await initialize(item);
            }
            return sendResponse(req, res, null);
        } catch (error) {
            return sendError(res, error);
        }
    }
);

export default router;
