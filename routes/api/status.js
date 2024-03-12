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
                updated_at: res.locals.session.api.updated_at,
                permission: res.locals.session.api.config.permission,
                rate_limit: res.locals.session.api.rate_limit ?? config.api.rate_limit.default_requests_per_window,
                resource: Object.keys(res.locals.session.api.config.resource).filter(function(item) {
                    return res.locals.session.api.config.resource[item].active
                })
            }
        })
    } catch(error) {
        console.log(error)
        res.json({
            status: "error",
            error
        })
    }
})

export default router;