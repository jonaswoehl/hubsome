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
import { getResourceByKey, initializeResource } from "../../core/cache/core.js";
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
        const {
            uuid
        } = sharedData;
        await database.shared.data.update(sharedData, resourceCode);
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