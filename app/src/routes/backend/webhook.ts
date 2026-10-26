import express from "express";
const router = express.Router();

import database from "@src/scripts/database/index.js";
import type { HTTPRequest, HTTPResponse } from "@src/types/index.js";
import { getEventCatalog, getEventCatalogKeys } from "@src/scripts/webhook/catalog.js";

router.get("/", function (req, res) {
    res.render("site/webhook/index", {});
});

router.get(
    "/edit",
    async (req: HTTPRequest, res: HTTPResponse): Promise<void> => {
        const webhookUuid = req.query.uuid?.toString();
        if (!webhookUuid) {
            throw "no webhook uuid provided";
        }
        const webhook = await database.webhook.data.get(webhookUuid);
        const catalogKeys = getEventCatalogKeys();
        return res.render("site/webhook/edit", {
            webhook_event_catalog: getEventCatalog(),
            // the subscribed keys that are not part of the catalog, e.g. the events of an extension
            webhook_event_custom: (webhook?.event ?? [])
                .filter(key => key !== "*" && !key.endsWith(".*") && !catalogKeys.includes(key))
                .join(", "),
            webhook_delivery: await database.webhook_delivery.all.getByWebhook(webhookUuid, 25)
        });
    }
);

export default router;
