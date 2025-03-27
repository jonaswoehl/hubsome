import { getResourceByKey, updateResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
import { update as orderDataUpdate } from "../../database/order/data.js";
import { getSnapshotFromArticle } from "../../database/order/shared.js";
import { update } from "../../database/resource_has_resource/all.js";
import { get } from "../../database/article/data.js";
import { extend } from "../../database/article/shared.js";
import { sortByAmount } from "../../database/cart/shared.js";

const database = {
    article: {
        data: {
            get
        },
        shared: {
            extend
        }
    },
    order: {
        data: {
            update: orderDataUpdate
        }
    },
    resource_has_resource: {
        all: {
            update
        }
    }
};
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").Order} orderData
 * @param {(import("@hubsome/types").ResourceUUID | import("@hubsome/types").Order)[]} articleUuidArray
 * @returns {Promise<import("@hubsome/types").Order>}
 */
export default async function (orderData, articleUuidArray) {
    try {
        // check if an array of uuid strings or extended data was provided
        const isStringArray = typeof articleUuidArray.at(0) === "string";
        await database.order.data.update(orderData);
        const articleArrayExtended = [];
        for (const item of articleUuidArray ?? []) {
            const originalData = await database.article.data.get(
                isStringArray ? item : item.uuid
            );
            await database.article.shared.extend(originalData);
            if (!isStringArray) {
                delete item.uuid;
            }
            articleArrayExtended.push(
                isStringArray
                    ? originalData
                    : Object.assign(originalData, {
                          snapshot: item
                      })
            );
        }
        // create a cart-like article array
        const articleArraySorted = sortByAmount(articleArrayExtended);
        await database.resource_has_resource.all.update(
            "order",
            orderData.uuid,
            "article",
            articleArraySorted?.map(function (item) {
                if (isStringArray) {
                    return {
                        target_resource_uuid: item.uuid,
                        target_resource: "article"
                    };
                }
                return {
                    target_resource_uuid: item.uuid,
                    target_resource: "article",
                    config: {
                        snapshot: getSnapshotFromArticle(item)
                    }
                };
            }) ?? null
        );
        await updateResource("order", orderData.uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("order", "uuid", orderData.uuid);
    } catch (error) {
        throw error;
    }
}
