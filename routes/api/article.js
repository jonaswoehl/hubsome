// --------------------------------------------------
// built in modules
// --------------------------------------------------
import express from "express";
const router = express.Router();

import * as database from "../../scripts/database/index.js";
import hook from "../../scripts/hook/index.js";

import { getExecutionTime } from "./shared.js";
import { removeCircularReferences } from "../../scripts/shared/filter.js";

router.get("/get", async function (req, res, next) {
    try {
        // get the current timestamp for calculating the execution time
        const executionStart = performance.now();
        const result = await hook["api/route/article/get"](res.locals.session.api, res.locals.session.api.uuid, req.query);
        // write a record to the database for statistics
        // database.event.data.create("api", res.locals.session.api.uuid, "request_success");
        // send the request result
        const safe = removeCircularReferences(result);
        return res.json({
            status: "success",
            time: getExecutionTime(executionStart),
            data: safe
        })
    } catch (error) {
        res.json({
            status: "error",
            time: getExecutionTime(res.locals.execution_start),
            error: error
        })
    }
})

router.get("/list", async function (req, res, next) {
    try {
        // get the current timestamp for calculating the execution time
        const executionStart = performance.now();
        const result = await hook["api/route/article/list"](res.locals.session.api, res.locals.session.api.uuid, req.query);
        // send the request result
        res.json({
            status: "success",
            time: getExecutionTime(executionStart),
            data: result
        })
    } catch (error) {
        res.json({
            status: "error",
            time: getExecutionTime(res.locals.execution_start),
            error: error
        })
    }
})

export default router;