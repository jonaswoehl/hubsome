import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import type { Cart } from "@src/types/index.js";

/**
 * clears all items in a cart but keeps the cart itself
 */
export default async function (cartUuid: Cart["uuid"]): Promise<void> {
    await hook["cart/set-article"](cartUuid, null);
    await core.cache.session.rebuild("backend");
}
