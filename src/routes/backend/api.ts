import express from "express";
const router = express.Router();

import database from "@src/scripts/database/index.js";
import type { HTTPRequest, HTTPResponse } from "@src/types/index.js";

router.get("/", function (req, res) {
    res.render("site/api/index", {});
});

router.get(
    "/edit",
    async function (req: HTTPRequest, res: HTTPResponse): Promise<void> {
        const apiUuid = req.query.uuid?.toString();
        if (!apiUuid) {
            throw "no api uuid provided";
        }
        const apiEvent = await database.event.data.getByResourceAndDate(
            "api",
            apiUuid,
            "current_month",
            "day"
        );
        const apiEventPrevious = await database.event.data.getByResourceAndDate(
            "api",
            apiUuid,
            "previous_month",
            "day"
        );
        return res.render("site/api/edit", {
            api_event: {
                current: apiEvent,
                previous: apiEventPrevious
            }
        });
    }
);

export default router;
