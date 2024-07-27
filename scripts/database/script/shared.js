import { extend as sharedExtend } from "../shared/data.js";

const extendableResources = [
    {
        resource: "cookie",
        code: "cookie"
    }
]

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