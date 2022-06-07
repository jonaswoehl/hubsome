/*
require the node modules
*/
const session = require("express-session");
const MYSQLStore = require("express-mysql-session")(session);
/*
require the custom node modules
*/
const config = require("../../../config.js");

module.exports = function(app) {
  // store the session data inside the main database
  var sessionStore = new MYSQLStore({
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
  // set the session on every request
  app.use(session({
    key: "session_cookie_name",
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
  app.use(function(req, res, next) {
    res.locals.session = req.session;
    next();
  })
}
