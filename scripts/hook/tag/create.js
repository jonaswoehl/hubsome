import { getResourceByKey, addResource } from "../../core/cache/core.js";
import { create } from "../../database/tag/data.js";
const database = {
    tag: {
        data: {
            create
        }
    }
};
import { create as createUuid } from "../../shared/uuid.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").Tag} tagData
 * @returns {Promise<import("@hubsome/types").Tag>}
 */
export default async function (tagData) {
    try {
        const uuid = createUuid();
        tagData.uuid = uuid;
        await database.tag.data.create(tagData);
        await addResource("tag", uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("tag", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
