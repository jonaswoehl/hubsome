import { update } from "../../database/collection/data.js";
import {
    update as resourceHasResourceUpdate,
    updateExtendableResources
} from "../../database/resource_has_resource/all.js";
const database = {
    collection: {
        data: {
            update
        }
    },
    resource_has_resource: {
        all: {
            update: resourceHasResourceUpdate
        }
    }
};
import {
    initializeResource,
    getResourceByKey,
    updateResource
} from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};
import { extendableResources } from "../../database/collection/shared.js";

/**
 *
 * @param {import("@hubsome/types").Collection} collectionData
 * @returns {Promise<import("@hubsome/types").Collection>}
 */
export default async function (collectionData) {
    try {
        const { uuid } = collectionData;
        await database.collection.data.update(collectionData);
        await updateExtendableResources(
            "collection",
            collectionData,
            extendableResources
        );
        await updateResource("collection", uuid);
        for (const resource of ["page", "post"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
        return getResourceByKey("collection", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
