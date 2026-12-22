import type { Application, NextFunction, Request, Response } from "express";
import type { Setting } from "@types";

import express from "express";

import core from "@src/scripts/core/index.js";
import { addReport, cspDefault, cspReportPath, getPolicy, getPolicyHeader, runWithNonce } from "@src/scripts/shared/csp.js";

/**
 * what stands before every route: the headers of the pages, the nonce of their scripts and the route for the reports
 * of the browsers - creates no session yet
 */
export default function (app: Application): void {
    app.post(cspReportPath, express.json({ type: ["application/csp-report", "application/json"], limit: "20kb" }), function (req: Request, res: Response) {
        addReport(req.body);
        res.status(204).end();
    });

    app.use(function (req: Request, res: Response, next: NextFunction) {
        const namespace = getNamespace();
        const backend = !!namespace && (req.path === `/${namespace}` || req.path.startsWith(`/${namespace}/`));
        const framed = backend || req.path.startsWith("/signin/device");
        const policy = core.cache.core.get<Setting>("setting")?.core.security?.csp;
        const mode = backend ? policy?.backend ?? cspDefault.backend : policy?.frontend ?? cspDefault.frontend;
        const header = getPolicyHeader(mode);
        runWithNonce(function (nonce) {
            if (header) {
                res.setHeader(header, getPolicy({ target: backend ? "backend" : "frontend", nonce, host: req.headers.host ?? "" }));
            }
            // clickjacking prevention for backend sites
            if (framed) {
                if (header !== "Content-Security-Policy" || !backend) {
                    res.appendHeader("Content-Security-Policy", "frame-ancestors 'self'");
                }
                res.setHeader("X-Frame-Options", "SAMEORIGIN");
            }
            next();
        });
    });
}

function getNamespace(): string | undefined {
    try {
        return core.cache.core.get<Setting>("setting")?.core.link.backend.namespace;
    } catch {
        // the settings are not cached yet
        return undefined;
    }
}
