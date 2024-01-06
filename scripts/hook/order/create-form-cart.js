import { get, remove } from "../../database/cart/data.js";
import { extendResource } from "../../database/cart/shared.js";
import { create as createOrder } from "../../database/order/data.js";
import { clear } from "../../database/cart_has_resource/data.js";
import { add } from "../../database/order_has_resource/data.js";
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
    cart_has_resource: {
        data: {
            clear
        }
    },
    order: {
        data: {
            create: createOrder
        }
    },
    order_has_resource: {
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
            await database.order_has_resource.data.add(orderData.uuid, "article", article.uuid, insertArticle);
        }
        await database.cart.data.remove(cartUuid);
        await database.cart_has_resource.data.clear(cartUuid, "article");
        await initializeDatabaseCart();
        await initializeDatabaseOrder();
        await core.cache.session.rebuild();
        return getResourceByKey("order", "uuid", orderUuid)
    } catch(error) {
        throw error
    }
}