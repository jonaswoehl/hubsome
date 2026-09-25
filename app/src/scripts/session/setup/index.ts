import session from "express-session";
import pgSession from "connect-pg-simple";

const SessionStore = pgSession(session);

import pool from "@src/scripts/database/setup/connection.js";
import core from "@src/scripts/core/index.js";
import type { Application } from "express";
import type { Setting } from "@src/types/index.js";

// store the session data inside the main database
export const sessionStore = new SessionStore({
    pool,
    tableName: "session",
    createTableIfMissing: false,

});

export default function (app: Application) {
    const setting = core.cache.core.get<Setting>("setting");
    // set the session on every request
    app.use(
        session({
            name: setting.core.security.session.general.key,
            secret: setting.core.security.session.general.secret,
            store: sessionStore,
            resave: false,
            rolling: true,
            saveUninitialized: true,
            cookie: {
                maxAge: setting.core.security.session.general.window,
                sameSite: "lax",
                secure: "auto"
            }
        })
    );
}
