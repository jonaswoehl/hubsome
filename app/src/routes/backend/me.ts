import express, { type NextFunction } from "express";
const router = express.Router();

import database from "@src/scripts/database/index.js";
import type { HTTPRequest, HTTPResponse } from "@types";
import { isBackendPageAllowed } from "@src/scripts/session/backend-access.js";
import { getBackgroundJobView } from "@src/scripts/view/background_job.js";
import { getMeSession } from "@src/scripts/view/me.js";

router.get("/", async (req: HTTPRequest, res: HTTPResponse, next: NextFunction) => {
    const userUuid = res.locals.session.user!.uuid;
    res.render("site/me/index", {
        passkey: await database.passkey.data.getByResource("user", userUuid),
        me_session: await getMeSession(userUuid, req.sessionID)
    });
});

// the background jobs, where the header leads to: a tab of the system information - a user who may not open that
// page sees their own background jobs here
router.get("/background-job", async (req: HTTPRequest, res: HTTPResponse) => {
    if (isBackendPageAllowed(res.locals.session.user!.uuid, "setting/system")) {
        res.redirect(`/${res.locals.setting.core.link.backend.namespace}/setting/system?tab=background`);
        return;
    }
    res.render("site/me/background-job", {
        background_job_view: await getBackgroundJobView(res.locals.session.user!.uuid, res.locals.connection)
    });
});

export default router;
