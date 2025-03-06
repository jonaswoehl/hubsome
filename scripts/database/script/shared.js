import { extend as sharedExtend } from "../shared/data.js";

/** @type {import("@hubsome/types").ExtendableResource[]} */
const extendableResources = [
    {
        resource: "cookie",
        code: "cookie"
    },
    {
        resource: "page",
        code: "page"
    }
]

/**
 * 
 * @param {import("@hubsome/types").Script} scriptItem 
 * @returns {Promise<import("@hubsome/types").Script>}
 */
async function extend (scriptItem) {
    try {
        await sharedExtend(scriptItem, "script", extendableResources);
        scriptItem._resource = "script";
        return scriptItem
    } catch(error) {
        throw error
    }
}

export {
    extend,
    extendableResources
}