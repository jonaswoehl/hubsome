import { create } from "../../database/collection/data.js";
const database = {
    collection: {
        data: {
            create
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
import { create as createUuid } from "../../shared/uuid.js";
const shared = {
    uuid: {
        create: createUuid
    }
};

/**
 * 
 * @param {import("@hubsome/types").Collection} collectionData 
 */
export default async function (collectionData) {
    try {
        const uuid = shared.uuid.create();
        collectionData.uuid = uuid;
        await database.collection.data.create(collectionData);
        await addResource("collection", uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("collection", "uuid", uuid);
    } catch(error) {

    }
}