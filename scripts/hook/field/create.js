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
};

import { rebuild } from "../../core/cache/session.js";
import {
    getResourceByKey,
    initializeResource,
    addResource
} from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};
import { create as createUuid } from "../../shared/uuid.js";

import { resource as resourceField } from "../../database/field/shared.js";

import { validate } from "../../shared/field.js";

/**
 *
 * @param {import("@hubsome/types").Field} fieldData
 * @returns {Promise<import("@hubsome/types").Field>}
 */
export default async function (fieldData) {
    try {
        const { resource } = fieldData;
        validate(fieldData.code);
        const uuid = createUuid();
        fieldData.uuid = uuid;
        await database.field.data.create(fieldData);
        await database.field.shared.createResourceField(fieldData);
        await addResource("field", uuid);
        await initializeResource(resource);
        if (!resourceField.includes(resource)) {
            await initializeResource("resource");
        }
        await core.cache.session.rebuild();
        return getResourceByKey("field", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
