import express, { type NextFunction } from "express";
const router = express.Router();

import database from "@src/scripts/database/index.js";
import type { HTTPRequest, HTTPResponse } from "@types";

router.get("/", async (req: HTTPRequest, res: HTTPResponse, next: NextFunction) => {
    res.render("site/me/index", {
        passkey: await database.passkey.data.getByResource(
            "user",
            res.locals.session.user!.uuid
        )
    });
});

export default router;
