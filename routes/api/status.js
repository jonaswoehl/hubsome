import express from "express";
import { getExecutionTime } from "./shared.js";
const router = express.Router();
import hook from "../../scripts/hook/index.js";

router.get("/access", function (req, res, next) {
    try {
        const data = hook["api/route/status/connection"](
            res.locals.session.api
        );
        res.json({
            status: "success",
            time: getExecutionTime(res.locals.execution_start),
            data
        });
    } catch (error) {
        res.json({
            status: "error",
            error
        });
    }
});

router.get("/system", async function (req, res, next) {
    try {
        const data = await hook["api/route/status/system"]();
        res.json({
            status: "success",
            time: getExecutionTime(res.locals.execution_start),
            data
        });
    } catch (error) {
        res.json({
            status: "error",
            error
        });
    }
});

export default router;
