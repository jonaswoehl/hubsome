import { extend as sharedExtend } from "../shared/data.js";

/** @type {import("@hubsome/types").ExtendableResource[]} */
const extendableResources = [
    {
        resource: "policy",
        code: "policy"
    }
];

/**
 *
 * @param {import("@hubsome/types").Collection} collectionItem
 * @returns {Promise<import("@hubsome/types").Collection>}
 */
async function extend(collectionItem) {
    try {
        await sharedExtend(collectionItem, "collection", extendableResources);
        collectionItem._resource = "collection";
        return collectionItem;
    } catch (error) {
        throw error;
    }
}

export { extend, extendableResources };