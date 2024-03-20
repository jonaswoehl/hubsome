import { update } from "../../database/shared/data.js";
import { getByCode } from "../../database/field/data.js";
import { updateResourceField } from "../../database/field/shared.js";
const database = {
    field: {
        data: {
            getByCode
        },
        shared: {
            updateResourceField
        }
    },
    shared: {
        data: {
            update
        }
    }
}
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeDatabaseResource } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            initializeDatabaseResource
        },
        session: {
            rebuild
        }
    }
}

export default async function (sharedData, resourceCode) {
    try {
        const {
            uuid
        } = sharedData;
        console.log(arguments)
        await database.shared.data.update(sharedData, resourceCode);
        if (sharedData.field.length > 0) {
            for (const { code, value } of sharedData.field) {
                const fieldData = await database.field.data.getByCode(code);
                if (!fieldData) {
                    throw `field with code ${code} not found`
                }
                await database.field.shared.updateResourceField(resourceCode, uuid, value, fieldData);
            }
        }
        await initializeDatabaseResource();
        await core.cache.session.rebuild();
        return getResourceByKey(resourceCode, "uuid", uuid)
    } catch(error) {
        throw error
    }
}