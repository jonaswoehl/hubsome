import { extend as sharedExtend } from "../shared/data.js";

/** @type {import("@hubsome/types").ExtendableResource[]} */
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
];

/**
 *
 * @param {import("@hubsome/types").File} fileItem
 * @param {object} [options]
 * @param {"shared_extend"} [options.issuer]
 * @returns {Promise<import("@hubsome/types").File>}
 */
async function extend(fileItem, options) {
    try {
        switch (options?.issuer) {
            case "shared_extend":
                break;
            default:
                await sharedExtend(
                    fileItem,
                    "file",
                    extendableResources,
                    options
                );
                break;
        }
        fileItem._resource = "file";
        return fileItem;
    } catch (error) {
        throw error;
    }
}

export { extend, extendableResources };
