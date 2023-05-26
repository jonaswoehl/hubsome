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

export default function (app) {
    // set the session on every request
    app.use(session({
        key: config.security.session.key,
        secret: config.security.session.secret,
        store: sessionStore,
        resave: true,
        rolling: true,
        secure: true,
        saveUninitialized: true,
        cookie: {
            maxAge: config.security.session.default_window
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

export { sessionStore }