import express from "express";
import http from 'http'
import bodyParser from "body-parser";
import * as config from "./config.js";
import * as core from "./scripts/core/index.js";
const app = express();
const server = http.createServer(app);

// --------------------------------------------------
// App initiliazation
// Registering of view engine
// --------------------------------------------------

// allows for getting data of html forms (e.g. email address on signin)
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({
  extended: true
}));

// session needs to be defined before the routes so it is available for them
import session from "./scripts/session/setup/index.js";
session(app);

// sockets need to be defined before the routes so they are available for them
import socket from "./scripts/socket/connection.js";
socket(server);

// routing is configured in the routes directory
import routes from "./routes/index.js";
routes(app);

core.boot.execute();
core.schedule.executeDefault();

// --------------------------------------------------
// Starting the app
// --------------------------------------------------
server.listen(config.app.port, function() {
  console.log("Example app listening at port: " + config.app.port);
})
