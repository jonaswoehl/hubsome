import { create } from "../../database/field/data.js";
import { createResourceField } from "../../database/field/shared.js";
const database = {
    field: {
        data: {
            create
        },
        shared: {
            createResourceField
        }
    }
}

import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeDatabaseField, initializeDatabaseResource } from "../../core/cache/core.js";
import { initializeResource } from "./update.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}
import { create as createUuid } from "../../shared/uuid.js";

import { resource as resourceField } from "../../database/field/shared.js";

export default async function (fieldData) {
    try {
        const {
            resource
        } = fieldData;
        const uuid = createUuid();
        fieldData.uuid = uuid;
        await database.field.data.create(fieldData);
        await database.field.shared.createResourceField(fieldData);
        await initializeDatabaseField();
        await initializeResource(resource);
        if (!resourceField.includes(resource)) {
            await initializeDatabaseResource();
        }
        await core.cache.session.rebuild();
        return getResourceByKey("field", "uuid", uuid)
    } catch(error) {
        throw error
    }
}