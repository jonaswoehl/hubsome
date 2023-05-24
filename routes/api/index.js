// --------------------------------------------------
// built in modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";
import * as shared from "../../scripts/shared/index.js";
import * as locale from "../../scripts/locale/index.js";
import * as apiShared from "./shared.js";

import routeArticle from "./article.js";
import routeStatus from "./status.js";
import routeOrder from "./order.js";

const api = {
    shared: apiShared
}

import cors from "cors";

router.use(cors());

// ----------
// permissions
// ----------
// verify that the request is authorized
router.get("/:endpoint?*", async function(req, res, next) {
    console.log(req.connection.remoteAddress)
    // get the current timestamp for calculating the execution time
    res.locals.execution_start = performance.now();
    try {
        if (!req.headers.authorization) {
            throw "no authorization header provided"
        }
        if (req.headers.authorization.split(" ")[0] !== "Bearer") {
            throw "token must be provided as Bearer"
        }
        if (!req.params.endpoint) {
            throw "no endpoint provided"
        }
        const token = req.headers.authorization.split(" ")[1];
        try {
            await database.token.data.verify(token, "api");
        } catch(error) {
            throw new shared.status.Status(403)
        }
        const tokenData = await database.token.data.getByToken(token);
        // get the api rights linked to the request token
        const apiData = await database.api.data.get(tokenData.resource_uuid);
        if (apiData.active === false) {
            // write a record to the database for statistics
            await database.event.data.create("api", apiData.uuid, "request_error-inactive");
            // api access is not marked as "active"
            // hand an error message to the global error
            throw "token suspended"
        }
        if (apiData.config.access.permission.read === false) {
            // write a record to the database for statistics
            await database.event.data.create("api", apiData.uuid, "request_error-permission");
            throw "permission for method 'read' denied";
        }
        res.locals.api = apiData;
        next();
    } catch(error) {
        // handling of global error
        res.json({
            status: "error",
            time: api.shared.getExecutionTime(res.locals.execution_start),
            error: error
        })
    }
});

router.use("/status", routeStatus);

router.get("/:resource/*", async function(req, res, next) {
    try {
        // evaluate wether the token was given the necessary permissions in the backend
        if (res.locals.api.config.resource[req.params.resource].active === false) {
            // write a record to the database for statistics
            await database.event.data.create("api", res.locals.api.uuid, "request_error-permission");
            throw `permission to resource ${req.params.resource} denied`;
        }
        // write a record to the database for statistics
        database.event.data.create("api", res.locals.api.uuid, "request");
        next();
    } catch(error) {
        // handling of global error
        res.json({
            status: "error",
            time: api.shared.getExecutionTime(res.locals.execution_start),
            error: error
        })
    }
})

router.get("/:resource/*", async function(req, res, next) {
    try {
        const localeRequest = req.query.locale ?? null;
        if (localeRequest && await locale.request.isLocaleSupported(localeRequest) === false) {
            throw "locale is not supported"
        }
        res.locals.locale = localeRequest;
        next();
    } catch(error) {
        // handling of global error
        res.json({
            status: "error",
            time: api.shared.getExecutionTime(res.locals.execution_start),
            error: error
        })
    }
})

router.use("/order", routeOrder);
router.use("/article", routeArticle);


process.on("unhandledRejection", function (reason, promise) {
    console.log(`unhandled rejection at ${promise} with reason ${reason}`)
})


export default router;
