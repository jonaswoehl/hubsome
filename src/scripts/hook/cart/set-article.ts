import type { Article, Cart, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import type { UpdateData } from "@src/scripts/database/resource_has_resource/all.js";

/**
 * overwrites the items in the requested cart
 */
export default async function (
    cartUuid: ResourceUUID,
    articleUuidArray: (ResourceUUID | Article)[] | null
): Promise<void> {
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
                        if (!item[property]) {
                            continue;
                        }
                        insertObject.config.snapshot[property] = item[property];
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
