import type { HTTPRequest, HTTPResponse } from "@src/types/index.js";

import express from "express";
const router = express.Router();

import { getAssistantView, getSeoView } from "@src/scripts/view/ai.js";

/**
 * the pages of the ai in the backend: the assistant and the seo page. their data is computed here and again by
 * their listeners before a refresh (`setTempValue`)
 */

router.get("/", function (req: HTTPRequest, res: HTTPResponse) {
    res.render("site/ai/index", {
        ai_assistant: getAssistantView(res.locals.session.user!.uuid)
    });
});

router.get("/seo", async function (req: HTTPRequest, res: HTTPResponse) {
    res.render("site/ai/seo", {
        ai_seo: await getSeoView(res.locals.session.user!.uuid)
    });
});

export default router;
