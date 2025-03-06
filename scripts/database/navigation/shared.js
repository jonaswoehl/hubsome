import { extend as sharedExtend } from "../shared/data.js";

/** @type {import("@hubsome/types").ExtendableResource[]} */
const extendableResources = [
    {
        resource: "section",
        code: "section"
    }
]

/**
 * 
 * @param {import("@hubsome/types").Navigation} navigationItem 
 * @returns {Promise<import("@hubsome/types").Navigation>}
 */
async function extend(navigationItem) {
    try {
        await sharedExtend(navigationItem, "navigation", extendableResources);
        navigationItem._resource = "navigation";
        return navigationItem
    } catch(error) {
        throw error
    }
}

export {
    extend,
    extendableResources
}