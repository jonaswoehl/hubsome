import express, { type NextFunction } from "express";
const router = express.Router();

import { sendResponse } from "@src/routes/api/shared.js";
import hook from "@src/scripts/hook/index.js";
import type { HTTPRequest, HTTPResponse } from "@src/types/index.js";

router.get("/get", (req: HTTPRequest, res: HTTPResponse, next: NextFunction) => {
    try {
        return sendResponse(req, res, hook["file/media/get"](null, req.query));
    } catch (error) {
        return res.status(500).json({
            status: "error",
            error
        });
    }
});

export default router;
