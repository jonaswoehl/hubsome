import { create as createUuid } from "../../shared/uuid.js";
import { create as createShared } from "../../database/shared/data.js";
import { updateResourceField } from "../../database/field/shared.js";
import { getByCode } from "../../database/field/data.js";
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
            create: createShared
        }
    }
}
import { getResourceByKey, initializeResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

import extract from "../field/extract.js";

/**
 * 
 * @param {import("@hubsome/types").SharedTemplate} sharedData 
 * @param {import("@hubsome/types").ResourceIdentifier} resourceCode 
 * @returns {Promise<object>}
 */
export default async function (sharedData, resourceCode) {
    try {
        const uuid = createUuid();
        sharedData.uuid = uuid;
        await database.shared.data.create(sharedData, resourceCode);
        const fieldsExtracted = await extract(resourceCode, sharedData);
        for (const { code, value } of fieldsExtracted ?? []) {
            const fieldData = await database.field.data.getByCode(code);
            if (!fieldData) {
                throw `field with code ${code} not found`
            }
            await database.field.shared.updateResourceField(resourceCode, uuid, value, fieldData);
        }
        await initializeResource("resource");
        await core.cache.session.rebuild();
        return getResourceByKey(resourceCode, "uuid", uuid)
    } catch(error) {
        throw error
    }
}