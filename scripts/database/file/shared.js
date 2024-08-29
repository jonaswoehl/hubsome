import { get as getTag } from "../tag/data.js";
import { extend as extendTag } from "../tag/shared.js";
import * as policy from "../policy/index.js";
import { extend as sharedExtend } from "../shared/data.js";
const database = {
    policy,
    tag: {
        data: {
            get: getTag
        },
        shared: {
            extend: extendTag
        }
    }
}

const extendableResources = [
    {
        resource: "file",
        code: "version"
    },
    {
        resource: "tag",
        code: "tag"
    },
    {
        resource: "policy",
        code: "policy"
    }
]

async function extend(fileItem) {
    try {
        try {
            if (fileItem.config) {
                fileItem.config = JSON.parse(fileItem.config)
            }
            await sharedExtend(fileItem, "file", extendableResources);
            fileItem._resource = "file";
        } catch(error) {}
        return fileItem
    } catch(error) {
        throw error
    }
}

export {
    extend,
    extendableResources
}