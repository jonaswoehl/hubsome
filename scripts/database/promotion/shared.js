import { extendFieldData, markField } from "../field/shared.js";
import { extend as sharedExtend } from "../shared/data.js";

/** @type {import("@hubsome/types").ExtendableResource[]} */
const extendableResources = [
    {
        resource: "article",
        code: "article"
    },
    {
        resource: "voucher",
        code: "voucher"
    }
]

/**
 * 
 * @param {import("@hubsome/types").Promotion} promotionItem 
 * @returns {Promise<import("@hubsome/types").Promotion>}
 */
async function extend (promotionItem) {
    try {
        await sharedExtend(promotionItem, "promotion", extendableResources);
        markField("promotion", promotionItem);
        await extendFieldData(promotionItem);
        promotionItem._resource = "promotion";
        return promotionItem
    } catch(error) {
        throw error
    }
}

export {
    extend,
    extendableResources
}