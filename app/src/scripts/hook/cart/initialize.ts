import hook from "@src/scripts/hook/index.js";
import database from "@src/scripts/database/index.js";
import { isMemberTemplate } from "@src/scripts/session/member-template.js";
import type {
    Cart,
    ResourceUUID
} from "@src/types/index.js";

/** the cart of a theme that names none */
export const cartIdentifierDefault = "shop";

/**
 * the cart of an owner with this identifier - created when the owner has none yet. without an identifier, the cart
 * `shop`
 */
export default async function (
    resource: string,
    resourceUuid: ResourceUUID,
    identifier?: string | null
): Promise<Cart> {
    // a member or a custom resource built on the member template
    if (resource !== "guest" && !isMemberTemplate(resource)) {
        throw "invalid cart resource";
    }
    const cartIdentifier = typeof identifier === "string" && identifier.trim() ? identifier.trim() : cartIdentifierDefault;
    const cartExisting = await database.cart.data.getByResource(resource, resourceUuid, cartIdentifier);
    if (cartExisting) {
        return await database.cart.shared.extend(cartExisting);
    }
    return await hook["cart/create"]({
        resource,
        resource_uuid: resourceUuid,
        identifier: cartIdentifier
    });
}
