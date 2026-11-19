import type { HTTPRequest, HTTPResponse, ResourceIdentifier, ResourceUUID } from "@types";

import express, { type NextFunction } from "express";
const router = express.Router();
import bodyParser from "body-parser";

import shared from "@src/scripts/shared/index.js";
import hook from "@src/scripts/hook/index.js";
import { Status } from "@src/scripts/shared/status.js";
import * as config from "@src/config.js";

/**
 * the passkey enrollment for the signed in frontend issuer (member or member of a custom resource
 * built on the member template) - the backend enrolls via its socket, see socket/backend.ts
 *
 * usage:
 * 1. `fetch("/passkey/registration/options", { method: "POST" })`
 * 2. `navigator.credentials.create(...)` with the returned options
 * 3. `fetch("/passkey/registration/verify", { method: "POST", body: { challenge, credential, name } })`
 */

function getIssuer(req: HTTPRequest): { resource: ResourceIdentifier; uuid: ResourceUUID } {
    const issuer = req.session.issuer?.frontend;
    if (!req.session.signin?.frontend || !issuer || issuer.resource === "guest") {
        throw new shared.status.Status(401, "not signed in");
    }
    return issuer;
}

function sendError(res: HTTPResponse, error: unknown) {
    const status =
        error instanceof Status
            ? error
            : new shared.status.Status(
                  403,
                  typeof error === "string" ? error : "invalid request"
              );
    return res.status(status.code).json({ message: status.message });
}

router.post(
    "/registration/options",
    bodyParser.json({ limit: config.app.body_limit_signin }),
    async (req: HTTPRequest, res: HTTPResponse, next: NextFunction) => {
        try {
            const { resource, uuid } = getIssuer(req);
            return res
                .status(200)
                .json(await hook["passkey/registration/options"](resource, uuid));
        } catch (error) {
            return sendError(res, error);
        }
    }
);

router.post(
    "/registration/verify",
    bodyParser.json({ limit: config.app.body_limit_signin }),
    async (
        req: HTTPRequest<{}, {}, { challenge: string; credential: any; name?: string | null }>,
        res: HTTPResponse,
        next: NextFunction
    ) => {
        try {
            const { resource, uuid } = getIssuer(req);
            const { public_key, ...passkeyData } = await hook["passkey/registration/verify"](
                resource,
                uuid,
                req.body.challenge,
                req.body.credential,
                req.body.name
            );
            return res.status(200).json(passkeyData);
        } catch (error) {
            return sendError(res, error);
        }
    }
);

export default router;
