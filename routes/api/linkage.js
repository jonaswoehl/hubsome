import express from "express";
import { getExecutionTime } from "./shared.js";
const router = express.Router();
import { initialize } from "../../scripts/linkage/client.js";
import bodyParser from "body-parser";

router.post("/initialize", bodyParser.json(), async function (req, res, next) {
    try {
        const { resource } = req.body;
        if (!resource) {
            throw "no resource provided";
        }
        if (Array.isArray(resource)) {
            for (const item of resource) {
                await initialize(item);
            }
        } else {
            await initialize(resource);
        }
        res.json({
            status: "success",
            time: getExecutionTime(res.locals.execution_start)
        });
    } catch (error) {
        res.json({
            status: "error",
            error
        });
    }
});

export default router;
