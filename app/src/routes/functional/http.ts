import type { HttpRouteRequest } from "@types";
import type { Application, NextFunction, Request, Response } from "express";

import express from "express";

import { matchHttpRoute } from "@src/scripts/theme/active.js";

/** the body of every request is read as text, whatever its content type says */
const readBody = express.text({ type: () => true, limit: "1mb" });

/**
 * hands the requests below a prefix an extension registered with `http.register` to its callback,
 * with whatever method they come - see `HttpRouteRequest`
 */
export default function (app: Application) {
    app.use(function (req: Request, res: Response, next: NextFunction) {
        const match = matchHttpRoute(req.path);
        if (!match) {
            return next();
        }
        readBody(req, res, async function (error?: unknown) {
            if (error) {
                return next(error);
            }
            try {
                const response = await match.definition.callback(toHttpRouteRequest(req, match.path));
                res.status(response.status);
                for (const [name, value] of Object.entries(response.headers ?? {})) {
                    res.setHeader(name, value);
                }
                if (response.body === null || response.body === undefined || response.status === 204 || response.status === 304) {
                    return res.end();
                }
                res.send(response.body);
            } catch (error) {
                console.error(`http route ${match.definition.prefix} failed`, error);
                if (!res.headersSent) {
                    res.sendStatus(500);
                }
            }
        });
    });
}

function toHttpRouteRequest(req: Request, path: string): HttpRouteRequest {
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(req.headers)) {
        if (value === undefined) {
            continue;
        }
        headers[name.toLowerCase()] = Array.isArray(value) ? value.join(", ") : value;
    }
    const query: Record<string, string> = {};
    for (const [name, value] of Object.entries(req.query)) {
        if (typeof value === "string") {
            query[name] = value;
        }
    }
    return {
        method: req.method.toUpperCase(),
        path,
        path_full: req.path,
        query,
        headers,
        // body-parser leaves an empty object behind for a request without a body
        body: typeof req.body === "string" ? req.body : "",
        origin: `${req.protocol}://${req.get("host") ?? req.hostname}`
    };
}
