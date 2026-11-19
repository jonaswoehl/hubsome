import session from "express-session";
import pgSession from "connect-pg-simple";

const SessionStore = pgSession(session);

import pool from "@src/scripts/database/setup/connection.js";
import core from "@src/scripts/core/index.js";
import type { Application } from "express";
import type { Setting } from "@src/types/index.js";
import { isApiSessionless } from "@src/scripts/theme/active.js";
import { getSessionSecret } from "@src/scripts/shared/secret.js";

// store the session data inside the main database
export const sessionStore = new SessionStore({
    pool,
    tableName: "session",
    createTableIfMissing: false,

});

export default function (app: Application) {
    const setting = core.cache.core.get<Setting>("setting");
    const sessionMiddleware = session({
        name: setting.core.security.session.general.key,
        secret: getSessionSecret(),
        store: sessionStore,
        resave: false,
        rolling: true,
        saveUninitialized: true,
        cookie: {
            maxAge: setting.core.security.session.general.window,
            sameSite: "lax",
            secure: "auto"
        }
    });
    // set the session on every request - except for the api endpoints an extension registered with
    // `session: false`
    app.use(function (req, res, next) {
        // the path within the api, without its version (`/api/v1/…` is `/api/…`)
        if (req.path.startsWith("/api/") && isApiSessionless(req.method, req.path.slice("/api".length).replace(/^\/v\d+(?=\/|$)/, ""))) {
            return next();
        }
        return sessionMiddleware(req, res, next);
    });
}
