import express from "express";
import { getExecutionTime } from "./shared.js";
const router = express.Router();

router.get("/", function(req, res, next) {
    try {
        res.json({
            status: "success",
            time: getExecutionTime(res.locals.execution_start),
            data: {
                authorized: true,
                updated_at: res.locals.api.updated_at,
                permission: res.locals.api.config.access.permission
            }
        })
    } catch(error) {
        res.error(error)
    }
})

export default router;