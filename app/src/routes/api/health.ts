import express, { type NextFunction } from "express";
const router = express.Router();

import type { HTTPRequest, HTTPResponse } from "@src/types/index.js";

router.get("/", (req: HTTPRequest, res: HTTPResponse, next: NextFunction): HTTPResponse => {
    return res.status(200).set("Content-Type", "text/plain").send("ok")
});

export default router;