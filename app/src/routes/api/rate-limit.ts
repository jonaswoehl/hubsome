import type { Request, Response } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { slowDown } from "express-slow-down";

import * as config from "@src/config.js";
import type { HTTPRequest, HTTPResponse } from "@src/types/index.js";

/**
 * the limits of the api, which the mcp server shares: one counter per address and per member token or key acting
 * for a member, wherever the request comes in - a key reaches no more through /mcp than through /api
 */

/**
 * the token a request of a member is counted by - a member token, or a key acting for a member (`api_member`, set by
 * /api and /mcp alike). null for everything else, which is counted by its address
 */
function getMemberCounter(res: Response): string | null {
    if (res.locals.member_access) {
        return res.locals.member_access.token_uuid;
    }
    if (res.locals.api_member && res.locals.session?.api) {
        return res.locals.session.api.uuid;
    }
    return null;
}

/**
 * delays every answer after 100 requests a minute from one address - independent of keys
 */
export const apiSpeedLimit = slowDown({
    windowMs: 1 * 60 * 1000,
    delayAfter: 100,
    delayMs: (hits) => hits * hits * 100
});

/**
 * the rate limit of the key, else the default of the instance - a member token and a key acting for a member are
 * counted on their own
 */
export const apiRateLimit = rateLimit({
    windowMs: config.api.rate_limit.default_window,
    limit: function (req: Request, res: Response): number {
        if (getMemberCounter(res)) {
            // a key acting for a member keeps its own limit
            return res.locals.session?.api?.rate_limit ?? config.api.rate_limit.member_requests_per_window;
        }
        return (
            res.locals.session?.api?.rate_limit ??
            config.api.rate_limit.default_requests_per_window
        );
    },
    // a member token counts on its own, everything else by the address it comes from
    keyGenerator: function (req: Request, res: Response): string {
        const member = getMemberCounter(res);
        return member
            ? `member_token:${member}`
            : ipKeyGenerator(req.ip ?? "");
    },
    message: function (req: HTTPRequest, res: HTTPResponse): string {
        return `you have reached your quota limit of ${res.locals.session?.api?.rate_limit ?? config.api.rate_limit.default_requests_per_window} request per 60 seconds`;
    },
    handler: async function (req, res, next, options): Promise<HTTPResponse> {
        const message = typeof options.message === "function"
            ? await options.message(req, res)
            : options.message;
        return res
            .status(options.statusCode)
            .send(message) as HTTPResponse;
    },
    skip: function (req) {
        if (!req.ip) {
            return false;
        }
        return ["::1"].includes(req.ip);
    }
});
