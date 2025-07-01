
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
                await fieldCreate(fieldData);
            }
            await initializeResource("field");
        }
        return;
    }
    await createTable(resourceData.code, schema);
    const uuid = createUuid();
    resourceData.uuid = uuid;
    await database.resource.data.create(resourceData);
    await initializeResource("resource");
    if (resourceData?.field?.length > 0) {
        for (const fieldData of resourceData.field) {
            await fieldCreate(fieldData);
        }
        await initializeResource("field");
    }
    await core.cache.session.rebuild();
    return getResourceByKey("resource", "uuid", uuid);
}
