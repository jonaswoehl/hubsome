import { create, getByCode } from "../../database/field/data.js";
import {
    createResourceField,
    resource as resourceField
} from "../../database/field/shared.js";
const database = {
    field: {
        data: {
            create,
            getByCode
        },
        shared: {
            createResourceField,
            resourceField
        }
    }
};

import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeResource } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};
import { create as createUuid } from "../../shared/uuid.js";

/**
 *
 * @param {import("@hubsome/types").Field} fieldData
 * @returns {Promise<import("@hubsome/types").Field>}
 */
export default async function (fieldData) {
    try {
        const { resource, code } = fieldData;
        if (await database.field.data.getByCode(code, fieldData.resource)) {
            return;
        }
        const uuid = createUuid();
        fieldData.uuid = uuid;
        await database.field.data.create(fieldData);
        await database.field.shared.createResourceField(fieldData);
        await initializeResource("field");
        await initializeResource(resource);
        if (!database.field.shared.resourceField.includes(resource)) {
            await initializeResource("resource");
        }
        await core.cache.session.rebuild();
        return getResourceByKey("field", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
