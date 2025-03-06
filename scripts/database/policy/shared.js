import { extend as sharedExtend } from "../shared/data.js";

/** @type {import("@hubsome/types").ExtendableResource[]} */
const extendableResources = [
    {
        resource: "advisor",
        code: "advisor",
    },
    {
        resource: "business",
        code: "business",
    },
    {
        resource: "division",
        code: "division",
    },
    {
        resource: "member",
        code: "member",
    },
    {
        resource: "membership",
        code: "membership",
    },
];

/**
 *
 * @param {import("@hubsome/types").Policy} policyItem
 * @returns {Promise<import("@hubsome/types").Policy>}
 */
async function extend(policyItem) {
    try {
        policyItem.item = {
            uuid: policyItem.uuid,
        };
        await sharedExtend(policyItem.item, "policy", extendableResources);
        delete policyItem.item.uuid;
        policyItem._resource = "policy";
        return policyItem;
    } catch (error) {
        throw error;
    }
}

export { extend, extendableResources };
