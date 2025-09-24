import type { Resource } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import {
    createTable,
    getColumns,
    tableExists
} from "@src/scripts/database/setup/initialize.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (resourceData: Resource): Promise<Resource> {
    if (!resourceData.template) {
        throw "missing resource template";
    }
    const {
        default: { column: schema }
    } = await import(`../../database/${resourceData.template}/setup.js`);
    if (await tableExists(resourceData.code)) {
        if (resourceData.field && resourceData?.field?.length > 0) {
            const columns = await getColumns(resourceData.code);
            for (const fieldData of resourceData.field) {
                if (
                    (await database.field.data.getByCode(
                        fieldData.code,
                        resourceData.code
                    )) &&
                    columns.some(function (item) {
                        return item.name === fieldData.code;
                    })
                ) {
                    continue;
                }
                fieldData.resource = resourceData.code;
                await hook["field/create"](fieldData);
            }
            await core.cache.core.initializeResource("field");
        }
        const resourceDataCurrent = await database.resource.data.getByCode(
            resourceData.code
        );
        if (!resourceDataCurrent) {
            throw `resource with code ${resourceData.code} not found`;
        }
        const updated = Object.keys(resourceData).some(function (item) {
            return resourceDataCurrent[item] !== resourceData[item];
        });
        if (updated) {
            await database.resource.data.update({
                ...resourceDataCurrent,
                ...resourceData
            });
            await core.cache.core.initializeResource("resource");
            await core.cache.session.rebuild();
        }
        return core.cache.core.getResourceByKey(
            "resource",
            "uuid",
            resourceDataCurrent.uuid
        );
    }
    await createTable(resourceData.code, schema);
    const uuid = shared.uuid.create();
    resourceData.uuid = uuid;
    await database.resource.data.create(resourceData);
    await core.cache.core.initializeResource("resource");
    if (resourceData.field && resourceData?.field?.length > 0) {
        for (const fieldData of resourceData.field) {
            if (!fieldData.resource) {
                fieldData.resource = resourceData.code;
            }
            await hook["field/create"](fieldData);
        }
        await core.cache.core.initializeResource("field");
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("resource", "uuid", uuid);
}
