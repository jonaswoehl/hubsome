import express from "express";
import core from "@src/scripts/core/index.js";
import * as cluster from "@src/scripts/core/cluster/sync.js";
import * as backgroundJob from "@src/scripts/core/background_job/index.js";
import * as telemetry from "@src/scripts/core/telemetry.js";
import observe from "./routes/functional/observe.js";

// --------------------------------------------------
// App initilization
// Registering of view engine
// --------------------------------------------------
await core.boot.execute();
core.scheduleJob.executeDefault();
await cluster.start();
await backgroundJob.start();
telemetry.start();

const app = express();

// the headers every response carries, before any route answers
app.disable("x-powered-by");
observe(app);
app.use(function (req, res, next) {
    // an upload is served as what its type says, never sniffed into html
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    if (req.secure) {
        res.setHeader("Strict-Transport-Security", "max-age=15552000");
    }
    next();
});
const { 
    http: serverHttp, 
    https: serverHttps 
} = await core.server.https.create(app);

// the raw http routes of the extensions come first: their requests are answered without a session,
// so a client polling one of them (e.g. a calendar app) does not leave a session behind every time
import { registerHttpRoute } from "./routes/functional/shared.js";
registerHttpRoute(app);

// the notifications of the payment providers - public and without a session as well, see the route
import paymentWebhookRoute from "./routes/functional/payment-webhook.js";
paymentWebhookRoute(app);

// session needs to be defined before the routes so it is available for them
import session from "./scripts/session/setup/index.js";
session(app);

// sockets need to be defined before the routes so they are available for them
import socket from "./scripts/socket/connection.js";
socket(serverHttp, serverHttps);

// routing is configured in the routes directory
import routes from "./routes/index.js";
routes(app);

process.on("unhandledRejection", function (reason, promise) {
    console.log(promise)
    console.log(`unhandled rejection at ${promise} with reason ${reason}`);
});

process.on("uncaughtException", function (error, origin) {
    console.log("uncaught exception");
    console.log(error);
    console.log(origin);
});

export { app };
