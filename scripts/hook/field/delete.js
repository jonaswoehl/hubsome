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
};

import {
    getResourceByKey,
    initializeResource,
    get
} from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

import mediaDeleteForResource from "../file/media/delete-for-resource.js";
const hook = {
    "file/media/delete-for-resource": mediaDeleteForResource
};

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} fieldUuid
 * @returns {Promise<void>}
 */
export default async function (fieldUuid) {
    try {
        const fieldData = getResourceByKey("field", "uuid", fieldUuid);
        const { code, resource, type } = fieldData;
        switch (type) {
            case "media":
                for (const { uuid: resourceUuid } of get(resource) ?? []) {
                    await hook["file/media/delete-for-resource"](
                        resource,
                        resourceUuid,
                        code
                    );
                }
                break;
        }
        try {
            await database.field.shared.removeResourceField(fieldUuid);
        } catch (error) {
            switch (error) {
                case "column does not exist":
                    break;
                default:
                    throw error;
            }
        }
        await database.field.data.remove(fieldUuid);
        await initializeResource("field");
        await initializeResource(resource);
        await core.cache.session.rebuild();
    } catch (error) {
        throw error;
    }
}
