import fieldCreate from "../field/create.js";
import * as database from "../../database/index.js";
import { tableExists, getColumns, createTable } from "../../database/setup/initialize.js";

import { rebuild } from "../../core/cache/session.js";

const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

import { getResourceByKey, initializeResource } from "../../core/cache/core.js";

import { create as createUuid } from "../../shared/uuid.js";

/**
 *
 * @param {import("@hubsome/types").Resource} resourceData
 * @returns {Promise<import("@hubsome/types").Resource>}
 */
export default async function (resourceData) {
    if (!resourceData.template) {
        throw "missing resource template"
    }
    const {
        default: { column: schema }
    } = await import(`../../database/${resourceData.template}/setup.js`);
    if (await tableExists(resourceData.code)) {
        if (resourceData?.field?.length > 0) {
            const columns = await getColumns(resourceData.code);
            for (const fieldData of resourceData.field) {
                if (await database.field.data.getByCode(fieldData.code, resourceData.code) && columns.some(function(item) {
                    return item.name === fieldData.code
                })) {
                    continue;
                }
                fieldData.resource = resourceData.code;
                await fieldCreate(fieldData);
            }
            await initializeResource("field");
        }
        const resourceDataCurrent = await database.resource.data.getByCode(resourceData.code);
        const updated = Object.keys(resourceData).some(function(item) {
            return resourceDataCurrent[item] !== resourceData[item]
        });
        if (updated) {
            await database.resource.data.update({
                ...resourceDataCurrent,
                ...resourceData
            });
            await initializeResource("resource");
            await core.cache.session.rebuild();
        }
        return getResourceByKey("resource", "uuid", resourceDataCurrent.uuid);
    }
    await createTable(resourceData.code, schema);
    const uuid = createUuid();
    resourceData.uuid = uuid;
    await database.resource.data.create(resourceData);
    await initializeResource("resource");
    if (resourceData?.field?.length > 0) {
        for (const fieldData of resourceData.field) {
            if (!fieldData.resource) {
                fieldData.resource = resourceData.code;
            }
            await fieldCreate(fieldData);
        }
        await initializeResource("field");
    }
    await core.cache.session.rebuild();
    return getResourceByKey("resource", "uuid", uuid);
}
