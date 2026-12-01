import express, { type NextFunction } from "express";
const router = express.Router();

import database from "@src/scripts/database/index.js";
import type { HTTPRequest, HTTPResponse } from "@types";
import { getMeSession } from "@src/scripts/view/me.js";

router.get("/", async (req: HTTPRequest, res: HTTPResponse, next: NextFunction) => {
    const userUuid = res.locals.session.user!.uuid;
    res.render("site/me/index", {
        passkey: await database.passkey.data.getByResource("user", userUuid),
        me_session: await getMeSession(userUuid, req.sessionID)
    });
});

export default router;
