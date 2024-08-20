import { createTable } from "../../database/setup/initialize.js";
import { create } from "../../database/resource/data.js";
import fieldCreate from "../field/create.js";

const database = {
    resource: {
        data: {
            create
        }
    },
    setup: {
        initialize: {
            createTable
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

import { getResourceByKey, initializeDatabaseResource } from "../../core/cache/core.js";

import { create as createUuid } from "../../shared/uuid.js";

export default async function (resourceData) {
    const {
        default: {
            column: schema
        }
    } = await import(`../../database/${resourceData.template}/setup.js`);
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