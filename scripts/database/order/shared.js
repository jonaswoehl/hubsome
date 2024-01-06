import { getResourceByKey } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            getResourceByKey
        }
    }
}
import { getOrder } from "../order_has_resource/data.js";
const database = {
    order_has_resource: {
        data: {
            getOrder
        }
    }
}

async function extend (orderItem) {
    try {
        const orderResourceData = await database.order_has_resource.data.getOrder(orderItem.uuid);
        orderItem.article = [];
        for (const item of orderResourceData) {
            if (item.resource !== "article") {
                continue
            }
            orderItem.article.push(item.resource_data)
        }
        if (orderItem.article.length === 0) {
            orderItem.article = null
        } else {
            orderItem.total = 0;
            for (const item of orderItem.article) {
                orderItem.total += item.price_total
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