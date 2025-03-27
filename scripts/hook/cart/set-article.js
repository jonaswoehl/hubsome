import { updateResource } from "../../core/cache/core.js";
import { updateSessionResourceCart } from "../../core/cache/session.js";
import { update as resourceHasResourceUpdate } from "../../database/resource_has_resource/all.js";
const database = {
    resource_has_resource: {
        all: {
            update: resourceHasResourceUpdate
        }
    }
};
import get from "./get.js";
const hook = {
    "cart/get": get
};
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

/**
 * overwrites the items in the requested cart
 * @param {import("@hubsome/types").ResourceUUID} cartUuid
 * @param {import("@hubsome/types").ResourceUUID[]} articleUuidArray
 * @returns {Promise<void>}
 */
export default async function (cartUuid, articleUuidArray) {
    try {
        const cartData = await hook["cart/get"](cartUuid);
        await database.resource_has_resource.all.update(
            "cart",
            cartUuid,
            "article",
            articleUuidArray.map(function (item) {
                const insertObject = {
                    target_resource_uuid: item,
                    target_resource: "article"
                };
                if (typeof item === "object") {
                    insertObject.target_resource_uuid = item.uuid;
                    for (const property of [
                        "amount",
                        "comment",
                        "price_sales"
                    ]) {
                        if (item[property]) {
                            if (!insertObject.config) {
                                insertObject.config = {
                                    snapshot: {}
                                };
                            }
                            insertObject.config.snapshot[property] =
                                item[property];
                        }
                    }
                }
                return insertObject;
            })
        );
        await updateResource("cart", cartUuid);
        await updateSessionResourceCart(
            cartData.resource_uuid,
            cartData.resource
        );
        await core.cache.session.rebuild("backend");
    } catch (error) {
        throw error;
    }
}
