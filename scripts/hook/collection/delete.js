import { get, remove } from "../../database/collection/data.js";
import { removeResource } from "../../database/resource_has_resource/all.js";
const database = {
    collection: {
        data: {
            get,
            remove
        }
    },
    resource_has_resource: {
        all: {
            removeResource
        }
    }
};

import { initializeResource } from "../../core/cache/core.js";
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
 * @param {import("@hubsome/types").ResourceUUID} uuid
 * @returns {Promise<void>}
 */
export default async function (uuid) {
    try {
        const collectionData = await database.collection.data.get(uuid);
        if (!collectionData) {
            throw `collection with uuid ${uuid} not found`;
        }
        await database.collection.data.remove(uuid);
        await database.resource_has_resource.all.removeResource(
            "collection",
            uuid
        );
        for (const resource of ["collection", "page", "post"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
    } catch (error) {
        throw error;
    }
}
