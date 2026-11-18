import express, { type NextFunction } from "express";
const router = express.Router();

import session from "@src/scripts/session/index.js";
import type { BrowserEnvironment, HTTPRequest, HTTPResponse } from "@types";
import core from "@src/scripts/core/index.js";

/**
 * POST request
 * handling of sign out requests
 * differentiating between frontend and backend is not necessary since member or user data will be cleared from the session
 * usage in html forms:
 * <form action="/signout" method="post"></form>
 */
router.get("{/:target}", async (
    req: HTTPRequest<{ target?: BrowserEnvironment }>, 
    res: HTTPResponse, 
    next: NextFunction
) => {
    // destroy the session of the member
    try {
        await session.registry.deregister(req);
    } catch (error) {
        console.log(error);
    }
    // redirect to the landing page for logging in again
    const setting = core.cache.core.get("setting");
    res.redirect(req.params.target === "backend" ? `/${setting.core.link.backend.namespace}` : "/");
});

export default router;
