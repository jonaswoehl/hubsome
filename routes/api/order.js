import express from "express";
import * as shared from "../../scripts/shared/index.js";
import { getExecutionTime } from "./index.js";
import * as database from "../../scripts/database/index.js";
import bodyParser from "body-parser";
const router = express.Router();

router.get("/", function(req, res, next) {
    try {
        
    } catch(error) {
        res.error(error)
    }
})

router.post("/create", bodyParser.urlencoded({ extended: true }), async function(req, res, next) {
    try {
        console.log(req.body)
        if ("article" in req.body === false) {
            throw "no article property provided"
        }
        if (Array.isArray(req.body.article) === false) {
            throw "article property needs to be of type 'array'"
        }
        if (req.body.article.length === 0) {
            throw "no article identifiers provided"
        }
        const article = [];
        for (const identifier of req.body.article) {
            const articleData = shared.uuid.verify(identifier) ? await database.article.data.get(identifier) : await database.article.data.getByReferenceNumber(identifier);
            article.push(articleData);
        }
        console.log(article)
        const uuid = shared.uuid.create();
        // await database.order.data.create(uuid, req.body.reference_number, null, null, "pending", "core", article)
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