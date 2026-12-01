import type { HTTPRequest, HTTPResponse } from "@src/types/index.js";

import express from "express";
const router = express.Router();

import { getInstanceEditView } from "@src/scripts/view/ai_instance.js";
import {
    capabilityValid,
    purposeValid,
    typeValid
} from "@src/scripts/database/ai_instance/shared.js";

const context = {
    type_valid: typeValid,
    capability_valid: capabilityValid,
    purpose_valid: purposeValid
};

router.get("/", function (req, res) {
    res.render("site/ai_instance/index", context);
});

router.get("/edit", async function (req: HTTPRequest, res: HTTPResponse) {
    res.render("site/ai_instance/edit", {
        ...context,
        ai_view: await getInstanceEditView(req.query.uuid)
    });
});

export default router;
