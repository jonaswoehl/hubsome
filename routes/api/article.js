import express from "express";
const router = express.Router();

import hook from "../../scripts/hook/index.js";

import { getExecutionTime, sendResponse } from "./shared.js";
import { removeCircularReferences } from "../../scripts/shared/filter.js";

router.get("/get", async function (req, res, next) {
    try {
        // get the current timestamp for calculating the execution time
        const result = await hook["api/route/article/get"](
            res.locals.session.api,
            res.locals.session.api.uuid,
            req.query
        );
        // write a record to the database for statistics
        // database.event.data.create("api", res.locals.session.api.uuid, "request_success");
        // send the request result
        const safe = removeCircularReferences(result);
        return sendResponse(req, res, safe)
    } catch (error) {
        res.json({
            status: "error",
            time: getExecutionTime(res.locals.execution_start),
            error: error
        });
    }
});

router.get("/list", async function (req, res, next) {
    try {
        const result = await hook["api/route/article/list"](
            res.locals.session.api,
            res.locals.session.api.uuid,
            req.query
        );
        // send the request result
        return sendResponse(req, res, result);
    } catch (error) {
        res.json({
            status: "error",
            time: getExecutionTime(res.locals.execution_start),
            error: error
        });
    }
});

export default router;
