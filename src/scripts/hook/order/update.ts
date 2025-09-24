import type { Article, Order, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

/** for orders that are not yet created */
export default function (
    orderData: Order,
    articleArray: ResourceUUID[]
): Promise<Order>;
/** for orders preserving the state of the articles */
export default function (
    orderData: Order,
    articleArray: Article[]
): Promise<Order>;
export default async function (
    orderData: Order,
    /** can either be
     * - an array of article uuids (the most recent article state is taken from the database)
     * - an array of article objects overriding the actual article state (e.g. from a snapshot) */
    articleArray: (Article | ResourceUUID)[]
): Promise<Order> {
    // check if an array of uuid strings or extended data was provided
    const isStringArray = typeof articleArray.at(0) === "string";
    await database.order.data.update(orderData);
    const articleArrayExtended: Article[] = [];
    for (const item of articleArray ?? []) {
        const originalData = await database.article.data.get(
            typeof item === "string" ? item : item.uuid
        );
        if (!originalData) {
            throw `article with uuid ${typeof item === "string" ? item : item.uuid} not found`;
        }
        const extended = await database.article.shared.extend(originalData);
        // if (typeof item === "object") {
        //     delete item.uuid;
        // }
        articleArrayExtended.push(
            isStringArray
                ? extended
                : Object.assign(extended, {
                      snapshot: item
                  })
        );
    }
    // create a cart-like article array
    const articleArraySorted =
        database.cart.shared.sortByAmount(articleArrayExtended);
    await database.resource_has_resource.all.update(
        "order",
        orderData.uuid,
        "article",
        articleArraySorted?.map(function (item) {
            if (isStringArray) {
                return {
                    target_resource_uuid: item.uuid,
                    target_resource: "article",
                    config: null
                };
            }
            return {
                target_resource_uuid: item.uuid,
                target_resource: "article",
                config: {
                    snapshot: database.order.shared.getSnapshotFromArticle(item)
                }
            };
        }) ?? null
    );
    await core.cache.core.updateResource("order", orderData.uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("order", "uuid", orderData.uuid);
}
