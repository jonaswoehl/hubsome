import express from "express";
import * as shared from "../../scripts/shared/index.js";
import { getExecutionTime } from "./index.js";
import * as database from "../../scripts/database/index.js";
import bodyParser from "body-parser";
const router = express.Router();
import listener from "../../scripts/listener/index.js";

router.get("/", function(req, res, next) {
    try {
        
    } catch(error) {
        res.error(error)
    }
})

router.post("/create", bodyParser.urlencoded({ extended: true }), async function(req, res, next) {
    try {
        console.log(req.body)
        const uuid = shared.uuid.create();
        await listener["order/create"](uuid, req.body.reference_number, null, null, "pending", "api", req.body.article);
        res.json({
            status: "success",
            time: getExecutionTime(res.locals.execution_start),
            data: {
                uuid: uuid
            }
        })
    } catch(error) {
        res.error(error)
    }
})

export default router;