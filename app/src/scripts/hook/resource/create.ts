import type { Resource, ResourceInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import { createIndexes, createTable } from "@src/scripts/database/setup/initialize.js";
import { mergeResourceDefault } from "@src/scripts/database/api/data.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { isApiSegmentReserved } from "@src/scripts/api/reserved.js";

export default async function (
    resourceData: ResourceInsert
): Promise<Resource> {
    database.resource.shared.assertResourceDefinition(resourceData.code, resourceData.template);
    // its items would never be reached through /api/<code> - hubsome answers that path itself
    if (isApiSegmentReserved(resourceData.code)) {
        throw `a resource can not be named ${resourceData.code} as /api/${resourceData.code} is a reserved api path`;
    }
    const {
        default: { column: schema, index }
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
    await createIndexes(resourceData.code, index ?? [], false, true);
    const uuid = await database.resource.data.create(resourceData);
    await core.cache.core.initializeResourceDefinition();
    if (resourceData.field && resourceData?.field?.length > 0) {
        for (const fieldData of resourceData.field) {
            await hook["field/create"](fieldData, { skip_cache: true });
        }
    }
    await core.cache.core.initializeCustomResource(resourceData.code);
    // add custom resource permission definition to all existing apis
    const apiAll = await database.api.all.get();
    if (apiAll) {
        for (const item of apiAll) {
            const { config } = item;
            mergeResourceDefault(config.resource, [resourceData.code]);
            await database.api.data.update({
                uuid: item.uuid,
                name: item.name,
                description: item.description,
                rate_limit: item.rate_limit,
                resource: item.resource,
                resource_uuid: item.resource_uuid,
                config,
                active: item.active,
                updated_by: resourceData.created_by
            });
        }
        await core.cache.core.initializeResource("api");
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("resource", "uuid", uuid);
}
