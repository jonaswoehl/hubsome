import * as session from "express-session";
import MySQLSession, { type MySQLStore } from "express-mysql-session";

const SessionStore = MySQLSession(session);

import connection from "@src/scripts/database/setup/connection.js";
import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import type { Application } from "express";
import type { Setting } from "@src/types/index.js";

// store the session data inside the main database
export const sessionStore = new SessionStore(
    {
        host: config.database.connection.host,
        port: config.database.connection.port,
        user: config.database.connection.user,
        password: config.database.connection.password,
        database: config.database.connection.name,
        createDatabaseTable: false,
        clearExpired: true,
        // use the existing table and map the columns
        schema: {
            tableName: "session",
            columnNames: {
                session_id: "session_id",
                expires: "expires_at",
                data: "data"
            }
        }
    },
    // @ts-ignore
    connection
) as MySQLStore;

export default function (app: Application) {
    const setting = core.cache.core.get<Setting>("setting");
    // set the session on every request
    app.use(
        session.default({
            name: setting.core.security.session.general.key,
            secret: setting.core.security.session.general.secret,
            store: sessionStore,
            resave: true,
            rolling: true,
            saveUninitialized: true,
            cookie: {
                maxAge: setting.core.security.session.general.window,
                sameSite: "none",
                secure: true
            }
        })
    );
}
