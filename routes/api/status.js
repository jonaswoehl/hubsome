import express from "express";
import { getExecutionTime } from "./shared.js";
const router = express.Router();

import * as config from "../../config.js";

router.get("/", function(req, res, next) {
    try {
        res.json({
            status: "success",
            time: getExecutionTime(res.locals.execution_start),
            data: {
                authorized: true,
                updated_at: res.locals.api.updated_at,
                permission: res.locals.api.config.permission,
                rate_limit: res.locals.api.rate_limit ?? config.api.rate_limit.default_requests_per_window,
                resource: Object.keys(res.locals.api.config.resource).filter(function(item) {
                    return res.locals.api.config.resource[item].active
                })
            }
        })
    } catch(error) {
        res.error(error)
    }
})

export default router;