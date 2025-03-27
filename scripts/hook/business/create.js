import { create as createBusiness } from "../../database/business/data.js";
import { create as createEvent } from "../../database/event/data.js";
import { create as createUuid } from "../../shared/uuid.js";
const database = {
    business: {
        data: {
            create: createBusiness
        }
    },
    event: {
        data: {
            create: createEvent
        }
    }
};
import { getResourceByKey, addResource } from "../../core/cache/core.js";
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
 * @param {import("@hubsome/types").Business} businessData
 * @param {object} [options]
 * @param {boolean} [options.cache_rebuild] skip rebuilding the core cache, can be helpful for performance improvements when batch creating
 * @returns {Promise<import("@hubsome/types").Business | undefined>}
 */
export default async function (businessData, options) {
    try {
        const uuid = createUuid();
        businessData.uuid = uuid;
        await database.business.data.create(businessData);
        if (options?.cache_rebuild === false) {
            return;
        }
        await addResource("business", uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("business", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
