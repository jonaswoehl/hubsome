import express from "express";
const router = express.Router();

import * as database from "../../scripts/database/index.js";

router.get("/", function (req, res) {
    res.render("site/api/index", {});
});

router.get("/edit", async function (req, res) {
    const apiUuid = req.query.uuid;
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
    res.render("site/api/edit", {
        api_event: {
            current: apiEvent,
            previous: apiEventPrevious
        }
    });
});

export default router;
