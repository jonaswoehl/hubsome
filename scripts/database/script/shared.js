import { extend as sharedExtend } from "../shared/data.js";

/** @type {import("@hubsome/types").ExtendableResources} */
const extendableResources = [
    {
        resource: "cookie",
        code: "cookie"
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