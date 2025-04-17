import {
    getResourceByKey,
    initializeResource,
    updateResource
} from "../../core/cache/core.js";
import { get, update } from "../../database/field/data.js";
const database = {
    field: {
        data: {
            get,
            update
        }
    }
};
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};
import { index } from "../../locale/dictionary.js";
const locale = {
    dictionary: {
        index
    }
};
import { validate } from "../../shared/field.js";

/**
 *
 * @param {import("@hubsome/types").Field} fieldData
 * @returns {Promise<import("@hubsome/types").Field>}
 */
export default async function (fieldData) {
    try {
        const { uuid, resource, code } = fieldData;
        validate(code);
        const fieldDataBefore = await database.field.data.get(uuid);
        await database.field.data.update(fieldData);
        await updateResource("field", uuid);
        if (fieldDataBefore.localize !== fieldData.localize) {
            await locale.dictionary.index(fieldData.resource);
        }
        if (fieldDataBefore.code !== fieldData.code) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
        return getResourceByKey("field", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
