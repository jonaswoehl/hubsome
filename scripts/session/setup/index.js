import session from "express-session";
import MYSQLStore from "express-mysql-session";
import connection from "../../database/setup/connection.js";
import * as config from "../../../config.js";
import { get } from "../../core/cache/core.js";

const MySQLStore = MYSQLStore(session);
// store the session data inside the main database
const sessionStore = new MySQLStore(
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
    connection
);

export default function (app) {
    const setting = get("setting");
    // set the session on every request
    app.use(
        session({
            key: setting.core.security.session.general.key,
            secret: setting.core.security.session.general.secret,
            store: sessionStore,
            resave: true,
            rolling: true,
            secure: true,
            saveUninitialized: true,
            cookie: {
                maxAge: setting.core.security.session.general.window,
                sameSite: "none",
                secure: true
            }
        })
    );
}

export { sessionStore };
