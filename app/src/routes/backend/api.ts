import express from "express";
const router = express.Router();

import database from "@src/scripts/database/index.js";
import type { HTTPRequest, HTTPResponse, Resource } from "@src/types/index.js";
import { getApiCustomEndpointResourceKeyAll } from "@src/scripts/theme/active.js";
import core from "@src/scripts/core/index.js";
import { apiNativeResource } from "@src/scripts/api/native.js";
import { getResourceAll as getMemberResourceAll } from "@src/scripts/session/member-template.js";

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
            },
            api_custom_endpoint_resource: getApiCustomEndpointResourceKeyAll(),
            api_native_resource: apiNativeResource,
            api_resource_extendable: database.api.shared.getExtendableResources(),
            // the resources whose members a key can act for
            api_member_resource: getMemberResourceAll(),
            api_resource_code_all: core.cache.core.get<Resource>("resource")?.map(item => item.code) ?? []
        });
    }
);

export default router;
