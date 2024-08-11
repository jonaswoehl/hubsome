import { getResourceByKey } from "../../core/cache/core.js";
import { extend as sharedExtend } from "../shared/data.js";
const core = {
    cache: {
        core: {
            getResourceByKey
        }
    }
}

const extendableResources = [
    {
        resource: "article",
        code: "article"
    },
    {
        resource: "cart",
        code: "cart"
    }
];

async function extend (orderItem) {
    try {
        await sharedExtend(orderItem, "order", extendableResources);
        if (orderItem.article) {
            orderItem.total = 0;
            orderItem.amount = 0;
            for (const item of orderItem.article) {
                orderItem.total += item.snapshot.price_total
                orderItem.amount += item.snapshot.amount
            }
        }
        orderItem.issuer = core.cache.core.getResourceByKey(orderItem.resource, "uuid", orderItem.resource_uuid);
        orderItem._resource = "order";
    } catch(error) {
        throw error
    }
}

export {
    extend
}