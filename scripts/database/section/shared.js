import { extend as sharedExtend } from "../shared/data.js";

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

async function extend(sectionItem) {
    try {
        await sharedExtend(sectionItem, "section", extendableResources);
        sectionItem._resource = "section";
        console.log(sectionItem)
        return sectionItem
    } catch(error) {
        throw error
    }
}

export {
    extend,
    extendableResources
}