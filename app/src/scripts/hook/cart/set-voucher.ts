import type { Cart } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import hook from "@src/scripts/hook/index.js";
import { releaseCart } from "@src/scripts/hook/cart/reservation.js";
import validate from "@src/scripts/hook/voucher/validate.js";

/**
 * enters a voucher for a cart - the code is checked for the owner of the cart (`voucher/validate`) and throws its
 * code if it can not be redeemed, e.g. `voucher_not_found`. `null` or an empty code takes the voucher out. the
 * discount is part of the totals of the cart from then on, and of the checkouts of PayPal and Stripe. the voucher
 * is redeemed when the cart becomes an order
 */
export default async function (cartUuid: Cart["uuid"], code: string | null): Promise<Cart> {
    const cartData = await hook["cart/get"](cartUuid);
    // a checkout that is open would charge the total from before
    await releaseCart(cartUuid);
    if (typeof code !== "string" || !code.trim()) {
        await database.cart.data.setVoucher(cartUuid, null);
    } else {
        const { voucher } = await validate(code, {
            resource: cartData.resource,
            resource_uuid: cartData.resource_uuid
        });
        const articleAllowed = (voucher.article ?? []).map(item => item.uuid);
        const lines = cartData.article ?? [];
        if (articleAllowed.length > 0 && lines.length > 0 && !lines.some(line => articleAllowed.includes(line.uuid))) {
            throw "voucher_article_mismatch";
        }
        await database.cart.data.setVoucher(cartUuid, voucher.uuid);
    }
    await core.cache.core.updateResource("cart", cartUuid);
    await core.cache.session.updateSessionResourceCart(cartData.resource_uuid, cartData.resource);
    await core.cache.session.rebuild("backend");
    return await hook["cart/get"](cartUuid);
}
