import express from "express";
const router = express.Router();

import type { HTTPRequest, HTTPResponse } from "@src/types/index.js";
import { getWebhookEditView } from "@src/scripts/view/webhook.js";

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
        return res.render("site/webhook/edit", await getWebhookEditView(webhookUuid));
    }
);

export default router;
