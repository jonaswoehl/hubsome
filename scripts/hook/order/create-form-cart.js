import { get, remove } from "../../database/cart/data.js";
import { extendResource } from "../../database/cart/shared.js";
import { create as createOrder } from "../../database/order/data.js";
import { add } from "../../database/resource_has_resource/data.js";
const database = {
    cart: {
        data: {
            get,
            remove
        },
        shared: {
            extendResource
        }
    },
    order: {
        data: {
            create: createOrder
        }
    },
    resource_has_resource: {
        data: {
            add
        }
    }
}
import { getResourceByKey, initializeDatabaseCart, initializeDatabaseOrder } from "../../core/cache/core.js";
import { create } from "../../shared/uuid.js";
const shared = {
    uuid: {
        create
    }
}
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

import hookCartDelete from "../cart/delete.js";

export default async function(cartUuid, orderUuid) {
    try {
        if (!orderUuid) {
            orderUuid = shared.uuid.create();
        }
        const cartData = await database.cart.data.get(cartUuid);
        await database.cart.shared.extendResource(cartData);
        if (!cartData.article || !Array.isArray(cartData.article) || cartData.article.length === 0) {
            throw `no articles in cart ${cartData.uuid}`
        }
        if (!orderUuid) {
            orderUuid = shared.uuid.create()
        }
        const orderData = {
            uuid: orderUuid,
            resource: cartData.resource,
            resource_uuid: cartData.resource_uuid,
            article: cartData.article
        }
        await database.order.data.create(orderData);
        for (const article of cartData.article) {
            const insertArticle = {
                uuid: article.uuid,
                reference_number: article.reference_number,
                name: article.name,
                description: article.description,
                vendor_uuid: article.vendor_uuid,
                _resource: "article",
                amount: article.amount,
                price_total: article.price_total
            };
            await database.resource_has_resource.data.add(orderData.uuid, "order", article.uuid, "article", "article", insertArticle);
        }
        await hookCartDelete(cartUuid, {
            cache_rebuild: false
        });
        await initializeDatabaseOrder();
        await core.cache.session.rebuild();
        return getResourceByKey("order", "uuid", orderUuid)
    } catch(error) {
        throw error
    }
}