import { createTable, tableExists } from "../../database/setup/initialize.js";
import { create } from "../../database/resource/data.js";
import { getByCode } from "../../database/field/data.js";
import fieldCreate from "../field/create.js";

const database = {
    field: {
        data: {
            getByCode
        }
    },
    resource: {
        data: {
            create
        }
    },
    setup: {
        initialize: {
            createTable,
            tableExists
        }
    }
}

import { rebuild } from "../../core/cache/session.js";

const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

import { getResourceByKey, initializeDatabaseField, initializeDatabaseResource } from "../../core/cache/core.js";

import { create as createUuid } from "../../shared/uuid.js";

export default async function (resourceData) {
    console.log(arguments)
    const {
        default: {
            column: schema
        }
    } = await import(`../../database/${resourceData.template}/setup.js`);
    if (await database.setup.initialize.tableExists(resourceData.code)) {
        if (resourceData?.field?.length > 0) {
            for (const fieldData of resourceData.field) {
                if (await database.field.data.getByCode(fieldData.code)) {
                    continue
                }
                await fieldCreate(fieldData)
            }
            await initializeDatabaseField();
        }
        return
    }
    await database.setup.initialize.createTable(resourceData.code, schema);
    const uuid = createUuid();
    resourceData.uuid = uuid;
    await database.resource.data.create(resourceData);
    await initializeDatabaseResource();
    if (resourceData?.field?.length > 0) {
        for (const fieldData of resourceData.field) {
            await fieldCreate(fieldData)
        }
        await initializeDatabaseField();
    }
    await core.cache.session.rebuild();
    return getResourceByKey("resource", "uuid", uuid)
}