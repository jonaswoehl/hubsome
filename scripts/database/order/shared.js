import { getResourceByKey } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            getResourceByKey
        }
    }
}

import { getBySourceResourceAndCode } from "../resource_has_resource/all.js";
const database = {
    resource_has_resource: {
        all: {
            getBySourceResourceAndCode
        }
    }
}

async function extend (orderItem) {
    try {
        const orderResourceData = await database.resource_has_resource.all.getBySourceResourceAndCode("order", orderItem.uuid, "article");
        orderItem.article = [];
        for (const item of orderResourceData) {
            if (item.resource !== "article") {
                continue
            }
            orderItem.article.push(item.config)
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