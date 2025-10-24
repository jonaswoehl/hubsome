import database from "@src/scripts/database/index.js";
import type { Cart, ResourceUUID } from "@src/types/index.js";

export default async function (cartUuid: ResourceUUID): Promise<Cart> {
    const cartData = await database.cart.data.get(cartUuid);
    if (!cartData) {
        throw `cart with uuid ${cartUuid} not found`;
    }
    return await database.cart.shared.extend(cartData);
}
