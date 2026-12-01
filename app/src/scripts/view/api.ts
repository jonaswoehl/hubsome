import type { Resource, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { apiNativeResource } from "@src/scripts/api/native.js";
import { getResourceAll as getMemberResourceAll } from "@src/scripts/session/member-template.js";
import { getApiCustomEndpointResourceKeyAll } from "@src/scripts/theme/active.js";

/** what the edit page of an api key shows besides the cache */
export async function getApiEditView(apiUuid: ResourceUUID) {
    return {
        api_event: {
            current: await database.event.data.getByResourceAndDate("api", apiUuid, "current_month", "day"),
            previous: await database.event.data.getByResourceAndDate("api", apiUuid, "previous_month", "day")
        },
        api_custom_endpoint_resource: getApiCustomEndpointResourceKeyAll(),
        api_native_resource: apiNativeResource,
        api_resource_extendable: database.api.shared.getExtendableResources(),
        // the resources whose members a key can act for
        api_member_resource: getMemberResourceAll(),
        api_resource_code_all: core.cache.core.get<Resource>("resource")?.map(item => item.code) ?? []
    };
}
