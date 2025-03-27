import { getByResource } from "../../database/cart/data.js";
const database = {
    cart: {
        data: {
            getByResource
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @param {string} identifier
 * @returns {Promise<import("@hubsome/types").Cart>}
 */
export default async function (resource, resourceUuid, identifier) {
    try {
        const cartData = await database.cart.data.getByResource(
            resource,
            resourceUuid,
            identifier
        );
        return cartData;
    } catch (error) {
        throw error;
    }
}
