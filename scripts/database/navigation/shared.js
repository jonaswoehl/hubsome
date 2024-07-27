import { extend as sharedExtend } from "../shared/data.js";

const extendableResources = [
    {
        resource: "section",
        code: "section"
    }
]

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