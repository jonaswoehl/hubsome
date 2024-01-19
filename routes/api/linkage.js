import express from "express";
import { getExecutionTime } from "./shared.js";
const router = express.Router();
import { triggerUpdate } from "../../scripts/linkage/server.js";

router.post("/initialize", async function(req, res, next) {
    try {
        console.log(res.locals.session.api)
        const { resource } = req.query;
        if (!resource) {
            throw "no resource provided"
        }
        if (Array.isArray(resource)) {
            for (const item of resource) {
                await triggerUpdate(item)
            }
        } else {
            await triggerUpdate(resource)
        }
        res.json({
            status: "success",
            time: getExecutionTime(res.locals.execution_start)
        })
    } catch(error) {
        res.error(error)
    }
})

export default router;