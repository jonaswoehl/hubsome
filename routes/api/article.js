// --------------------------------------------------
// built in modules
// --------------------------------------------------
import express from "express";
const router = express.Router();

import * as core from "../../scripts/core/index.js";
import * as database from "../../scripts/database/index.js";
import * as locale from "../../scripts/locale/index.js";

import { filterInternalProperty, extendExtensionData, getExecutionTime } from "./shared.js";

router.get("/get", async function(req, res, next) {
    try {
        // get the current timestamp for calculating the execution time
        const executionStart = performance.now();
        const { 
            reference_number: referenceNumber,
            uuid
        } = req.query;
        if (!referenceNumber && !uuid) {
            throw "missing identifier of type 'reference_number' or 'uuid'"
        }
        const resourceData = uuid ? core.cache.core.getResourceByKey("article", "uuid", uuid, true) : core.cache.core.getResourceByKey("article", "reference_number", referenceNumber, true);
        if (res.locals.locale) {
            await locale.localize.resource(resourceData, "article", res.locals.locale)
        }
        const t2 = performance.now();
        await extendExtensionData(resourceData, "article", {
            reference_number: referenceNumber,
            locale: res.locals.locale
        }, res.locals.session.id);
        console.log(`[routes/api][extendExtensionData] extending all extensions took ${performance.now() - t2} ms`)
        const t1 = performance.now();
        filterInternalProperty(res.locals.api, resourceData);
        console.log(`[routes/api][filterInternalProperty] done after ${performance.now() - t1} ms`)
        // write a record to the database for statistics
        database.event.data.create("api", res.locals.api.uuid, "request_success");
        // send the request result
        res.json({
            status: "success",
            time: getExecutionTime(executionStart),
            data: resourceData
        })
    } catch(error) {
        console.log(error)
        res.json({
            status: "error",
            time: getExecutionTime(res.locals.execution_start),
            error: error
        })
    }
})

export default router;