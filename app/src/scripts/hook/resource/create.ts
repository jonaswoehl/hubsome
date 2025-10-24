import type { Resource, ResourceInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import { createTable } from "@src/scripts/database/setup/initialize.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";

export default async function (
    resourceData: ResourceInsert
): Promise<Resource> {
    const {
        default: { column: schema }
    } = await import(`../../database/${resourceData.template}/setup.js`);
    if (
        resourceData.backend_component_type &&
        !database.component.shared.typeValid.includes(
            resourceData.backend_component_type
        )
    ) {
        throw `invalid navigation group ${resourceData.backend_component_type}; valid groups are ${database.component.shared.typeValid.join(", ")}`;
    }
    await createTable(resourceData.code, schema);
    const uuid = await database.resource.data.create(resourceData);
    await core.cache.core.initializeResource("resource");
    if (resourceData.field && resourceData?.field?.length > 0) {
        for (const fieldData of resourceData.field) {
            await hook["field/create"](fieldData);
        }
        await core.cache.core.initializeResource("field");
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("resource", "uuid", uuid);
}
