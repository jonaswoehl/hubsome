import type { Article, Order, OrderArticle, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { roundToCent } from "@src/scripts/shared/price.js";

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
    // the lines whose article was deleted - there is nothing to take anew, they stay as they are
    const articleDeleted: OrderArticle[] = [];
    for (const item of articleArray ?? []) {
        const originalData = await database.article.data.get(
            typeof item === "string" ? item : item.uuid
        );
        if (!originalData && typeof item !== "string" && (item as OrderArticle).deleted && (item as OrderArticle).snapshot) {
            articleDeleted.push(item as OrderArticle);
            continue;
        }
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
                : Object.assign(extended, getLine(item as OrderArticle))
        );
    }
    // create a cart-like article array
    const articleArraySorted =
        database.cart.shared.sortByAmount(articleArrayExtended);
    await database.resource_has_resource.all.update(
        "order",
        orderData.uuid,
        "article",
        [...(articleArraySorted ?? []), ...articleDeleted].map(function (item) {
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
                    snapshot: (item as OrderArticle).deleted ? item.snapshot : database.order.shared.getSnapshotFromArticle(item)
                }
            };
        })
    );
    await core.cache.core.updateResource("order", orderData.uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("order", "uuid", orderData.uuid);
}

/**
 * what a line keeps while the rest of it is taken from the article anew. a line of an order has its units, comment
 * and price in its snapshot - next to it is the article as it is now, so its price is not the one ordered. a line of
 * a cart, or an article given an `amount` or a `comment`, has them on itself. a discount is never more than the line
 */
function getLine(item: OrderArticle): Pick<OrderArticle, "snapshot" | "discount"> {
    const amount = item.amount ?? item.snapshot?.amount ?? 1;
    const priceSales = item.snapshot?.price_sales ?? item.price_sales;
    const discount = item.discount ?? item.snapshot?.discount ?? null;
    return {
        snapshot: { ...item.snapshot, amount, comment: item.comment ?? item.snapshot?.comment, price_sales: priceSales },
        discount: discount ? { ...discount, net: Math.min(discount.net, roundToCent(amount * priceSales)) } as OrderArticle["discount"] : null
    };
}
