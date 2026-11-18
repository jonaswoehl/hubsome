import express from "express";
import bodyParser from "body-parser";

import hook from "@src/scripts/hook/index.js";
import { handleApi } from "./shared.js";
import * as config from "@src/config.js";

/**
 * the checkout of an order through the api - reading orders is the generic endpoint's (routes/api/native.ts)
 *
 * - `POST /` an order
 */
const router = express.Router();

router.post("/", bodyParser.json({ limit: config.app.body_limit }), handleApi((apiData, req) => hook["api/route/order/create"](apiData, apiData.uuid, req.body)));

export default router;
