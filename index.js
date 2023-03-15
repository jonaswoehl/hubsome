import express from "express";
// import http from "http";
import https from "https";
import { promises as fs } from "fs";
import path from "path";
import bodyParser from "body-parser";
import * as config from "./config.js";
import { boot, schedule } from "./scripts/core/index.js";
const core = {
    boot: boot,
    schedule: schedule
}
const app = express();
// const server = http.createServer(app);
const server = https.createServer({
    key: await fs.readFile(path.join(config.app.root, config.app.certificate.path, config.app.certificate.directory, "key.pem")),
    cert: await fs.readFile(path.join(config.app.root, config.app.certificate.path, config.app.certificate.directory, "cert.pem")),
    // passphrase: "elaskon_hub_2023"
}, app);

// --------------------------------------------------
// App initiliazation
// Registering of view engine
// --------------------------------------------------

// allows for getting data of html forms (e.g. email address on signin)
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({
    extended: true
}));

await core.boot.execute();
core.schedule.executeDefault();

// session needs to be defined before the routes so it is available for them
import session from "./scripts/session/setup/index.js";
session(app);

// sockets need to be defined before the routes so they are available for them
import socket from "./scripts/socket/connection.js";
socket(server);

// routing is configured in the routes directory
import routes from "./routes/index.js";
routes(app);

// --------------------------------------------------
// Starting the app
// --------------------------------------------------
server.listen(config.app.port, function () {
    console.log(`App listening at ${config.app.port}`);
})