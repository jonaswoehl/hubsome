import session from "express-session";
import MYSQLStore from "express-mysql-session";
import * as config from "../../../config.js";

MYSQLStore(session);
// store the session data inside the main database
const sessionStore = new MYSQLStore({
    host: config.database.connection.host,
    port: config.database.connection.port,
    user: config.database.connection.user,
    password: config.database.connection.password,
    database: config.database.connection.database,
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
});

const sessionCookieName = "session";

export default function (app) {
    // set the session on every request
    app.use(session({
        key: sessionCookieName,
        secret: "session_cookie_secret",
        store: sessionStore,
        resave: true,
        rolling: true,
        secure: true,
        saveUninitialized: true,
        cookie: {
            maxAge: 60 * 60 * 1000
        }
    }));
    // make the session object available in the template
    app.use(function (req, res, next) {
        // create a shallow copy of the session object to prevent overloading the session store with the extended information
        res.locals.session = {
            ...req.session,
            ...{
                id: req.sessionID
            }
        };
        next();
    })
}

export { sessionCookieName, sessionStore }