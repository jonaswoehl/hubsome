import database from "@src/scripts/database/index.js";
import type {
    Cart,
    ResourceIdentifier,
    ResourceUUID
} from "@src/types/index.js";
/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @param {string} identifier
 * @returns {Promise<import("@hubsome/types").Cart>}
 */
export default async function (
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    identifier?: Cart["identifier"]
): Promise<Cart> {
    const cartData = await database.cart.data.getByResource(
        resource,
        resourceUuid,
        identifier
    );
    if (!cartData) {
        throw `cart for resource ${resource} with uuid ${resourceUuid} not found`;
    }
    return await database.cart.shared.extend(cartData);
}
