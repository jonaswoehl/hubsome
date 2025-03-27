import hookCartCreate from "../cart/create.js";
import hookCartSetArticle from "../cart/set-article.js";
import hookOrderCreateFromCart from "../order/create-form-cart.js";
const hook = {
    "cart/create": hookCartCreate,
    "cart/set-article": hookCartSetArticle,
    "order/create-from-cart": hookOrderCreateFromCart
};

/**
 *
 * @param {import("@hubsome/types").Order} orderData
 * @param {import("@hubsome/types").ResourceUUID[]} articleUuidArray
 * @returns {Promise<import("@hubsome/types").Order>}
 */
export default async function (orderData, articleUuidArray) {
    try {
        if (
            !articleUuidArray ||
            !Array.isArray(articleUuidArray) ||
            articleUuidArray.length === 0
        ) {
            throw "invalid article array input";
        }
        const { uuid: cartUuid } = await hook["cart/create"]({
            resource: orderData.resource,
            resource_uuid: orderData.resource_uuid
        });
        await hook["cart/set-article"](cartUuid, articleUuidArray);
        const orderCreated = await hook["order/create-from-cart"](
            cartUuid,
            orderData
        );
        return orderCreated;
    } catch (error) {
        throw error;
    }
}
