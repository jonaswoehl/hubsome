import express from "express";
import { getExecutionTime } from "./shared.js";
import bodyParser from "body-parser";
const router = express.Router();
import hook from "../../scripts/hook/index.js";

router.get("/", function (req, res, next) {
    try {
    } catch (error) {
        res.error(error);
    }
});

router.post("/create", bodyParser.json(), async function (req, res, next) {
    try {
        const orderData = await hook["api/route/order/create"](
            res.locals.session.api,
            res.locals.session.api.uuid,
            req.body,
            req.query
        );
        res.json({
            status: "success",
            time: getExecutionTime(res.locals.execution_start),
            data: orderData
        });
    } catch (error) {
        res.status(500);
    }
});

export default router;
