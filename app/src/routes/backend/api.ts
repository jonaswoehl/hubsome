import express from "express";
const router = express.Router();

import type { HTTPRequest, HTTPResponse } from "@src/types/index.js";
import { getApiEditView } from "@src/scripts/view/api.js";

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
        return res.render("site/api/edit", await getApiEditView(apiUuid));
    }
);

export default router;
