import { removeResourceField } from "../../database/field/shared.js";
import { remove } from "../../database/field/data.js";
const database = {
    field: {
        data: {
            remove
        },
        shared: {
            removeResourceField
        }
    }
}

import { getResourceByKey, initializeDatabaseField } from "../../core/cache/core.js";
import { initializeResource } from "./update.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (fieldUuid) {
    try {
        const fieldData = getResourceByKey("field", "uuid", fieldUuid);
        const {
            resource
        } = fieldData;
        await database.field.shared.removeResourceField(fieldUuid);
        await database.field.data.remove(fieldUuid);
        await initializeDatabaseField();
        await initializeResource(resource);
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}