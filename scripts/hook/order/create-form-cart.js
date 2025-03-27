import { get, remove } from "../../database/cart/data.js";
import { extend } from "../../database/cart/shared.js";
import { create as createOrder } from "../../database/order/data.js";
import { getSnapshotFromArticle } from "../../database/order/shared.js";
import { add } from "../../database/resource_has_resource/data.js";
const database = {
    cart: {
        data: {
            get,
            remove
        },
        shared: {
            extend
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
};
import { getResourceByKey, addResource } from "../../core/cache/core.js";
import { create } from "../../shared/uuid.js";
const shared = {
    uuid: {
        create
    }
};
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

import hookCartDelete from "../cart/delete.js";
const hook = {
    "cart/delete": hookCartDelete
};

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} cartUuid
 * @param {import("@hubsome/types").Order} orderData
 * @returns {Promise<import("@hubsome/types").Order>}
 */
export default async function (cartUuid, orderData) {
    try {
        if (!orderData.uuid) {
            orderData.uuid = shared.uuid.create();
        }
        const cartData = await database.cart.data.get(cartUuid);
        await database.cart.shared.extend(cartData);
        if (
            !cartData.article ||
            !Array.isArray(cartData.article) ||
            cartData.article.length === 0
        ) {
            throw `no articles in cart ${cartData.uuid}`;
        }
        orderData.article = cartData.article;
        await database.order.data.create(orderData);
        for (const article of cartData.article) {
            const config = {
                snapshot: getSnapshotFromArticle(article)
            };
            await database.resource_has_resource.data.add(
                orderData.uuid,
                "order",
                article.uuid,
                "article",
                "article",
                config
            );
        }
        await hook["cart/delete"](cartUuid, {
            cache_rebuild: false
        });
        await addResource("order", orderData.uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("order", "uuid", orderData.uuid);
    } catch (error) {
        throw error;
    }
}
