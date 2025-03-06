import { extend as sharedExtend } from "../shared/data.js";

/** @type {import("@hubsome/types").ExtendableResource[]} */
const extendableResources = [
    {
        resource: "page",
        code: "item"
    },
    {
        resource: "post",
        code: "item"
    }
]

/**
 * 
 * @param {import("@hubsome/types").Section} sectionItem 
 * @returns {Promise<import("@hubsome/types").Section>}
 */
async function extend(sectionItem) {
    try {
        await sharedExtend(sectionItem, "section", extendableResources);
        sectionItem._resource = "section";
        return sectionItem
    } catch(error) {
        throw error
    }
}

export {
    extend,
    extendableResources
}