import type { Article, CartLine, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import check from "@src/scripts/hook/article/stock/check.js";
import { sum } from "@src/scripts/hook/article/stock/shared.js";
import hook from "@src/scripts/hook/index.js";
import { releaseCart } from "@src/scripts/hook/cart/reservation.js";
import type { UpdateData } from "@src/scripts/database/resource_has_resource/all.js";

/**
 * overwrites the items in the requested cart - throws a `StockError` (409) if an article can not be bought in the
 * amount, unless `stock_check` is false (e.g. the renewal of a subscription, which is paid already)
 */
export default async function (
    cartUuid: ResourceUUID,
    articleUuidArray: (ResourceUUID | CartLine | Article)[] | null,
    options?: { stock_check?: boolean }
): Promise<void> {
    await releaseCart(cartUuid);
    if (options?.stock_check !== false) {
        check(sum((articleUuidArray ?? []).map(item => typeof item === "string"
            ? { uuid: item, amount: 1 }
            : { uuid: item.uuid, amount: Number((item as CartLine).amount ?? 1) })));
    }
    const cartData = await hook["cart/get"](cartUuid);
    await database.resource_has_resource.all.update(
        "cart",
        cartUuid,
        "article",
        articleUuidArray?.map(function (item) {
            switch (typeof item) {
                case "object": {
                    const insertObject: UpdateData = {
                        target_resource_uuid: item.uuid,
                        target_resource: "article",
                        config: {}
                    };
                    insertObject.config = {
                        snapshot: {}
                    };
                    for (const property of [
                        "amount",
                        "comment",
                        "price_sales"
                    ]) {
                        const value = (item as Record<string, unknown>)[property];
                        if (!value) {
                            continue;
                        }
                        insertObject.config.snapshot[property] = value;
                    }
                    return insertObject;
                }
                case "string": {
                    const insertObject: UpdateData = {
                        target_resource_uuid: item,
                        target_resource: "article",
                        config: null
                    };
                    return insertObject;
                }
                default:
                    throw `invalid type ${typeof item}`;
            }
        }) ?? null
    );
    await core.cache.core.updateResource("cart", cartUuid);
    await core.cache.session.updateSessionResourceCart(
        cartData.resource_uuid,
        cartData.resource
    );
    await core.cache.session.rebuild("backend");
}
