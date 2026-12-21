import type { Order, OrderInsert, OrderStockOptions, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";
import release from "@src/scripts/hook/article/stock/release.js";
import reserve from "@src/scripts/hook/article/stock/reserve.js";
import { fromArticle } from "@src/scripts/hook/article/stock/shared.js";
import { applyVoucher } from "@src/scripts/database/cart/shared.js";
import { queueOrderMail } from "@src/scripts/email/order.js";
import { recordEvent } from "../event/shared.js";

/**
 * an order of the lines of a cart, then the cart is deleted. the voucher of the cart is redeemed for the order:
 * before it is written while it is not paid yet (a voucher used up in the meantime stops it), after it is written
 * when it is paid already (PayPal, Stripe - the discount was charged, so it stays even if the voucher can not be
 * redeemed anymore). the buyer gets the mail `order_created`, see `email/order`
 */
export default async function (
    cartUuid: ResourceUUID,
    orderData: OrderInsert,
    options: OrderStockOptions = {}
): Promise<Order> {
    const cartData = await database.cart.data.get(cartUuid);
    if (!cartData) {
        throw `cart with uuid ${cartUuid} not found`;
    }
    const cartExtended = await database.cart.shared.extend(cartData);
    if (
        !cartExtended.article ||
        !Array.isArray(cartExtended.article) ||
        cartExtended.article.length === 0
    ) {
        throw `no articles in cart ${cartExtended.uuid}`;
    }
    const mode = options.stock ?? "reserve";
    // paid at the provider before the order is written - with the discount the cart had then
    const paid = mode !== "reserve";
    let voucherCode = cartExtended.voucher?.code ?? null;
    if (!cartExtended.voucher && cartExtended.voucher_uuid && paid) {
        const voucherRaw = await database.voucher.data.get(cartExtended.voucher_uuid);
        if (voucherRaw) {
            const voucher = await database.voucher.shared.extend(voucherRaw);
            applyVoucher(cartExtended.article, voucher);
            voucherCode = voucher.code;
        }
    }
    const orderUuid = orderData.uuid ?? shared.uuid.create();
    orderData.uuid = orderUuid;
    orderData.voucher_code = voucherCode ?? orderData.voucher_code ?? null;
    orderData.email = orderData.email || (cartExtended.issuer as { email?: string | null } | undefined)?.email || null;
    // the stock first - an article that can not be bought stops the order before anything is written
    const stock = mode === "reserved"
        ? { change: options.stock_change ?? [], oversold: [] }
        : await reserve(fromArticle(cartExtended.article), { allow_negative: mode === "oversell" });
    let uuid: ResourceUUID;
    try {
        if (voucherCode && !paid) {
            await hook["voucher/redeem"](voucherCode, {
                resource: cartExtended.resource,
                resource_uuid: cartExtended.resource_uuid,
                order_uuid: orderUuid
            });
        }
        orderData.article = cartExtended.article;
        uuid = await database.order.data.create(orderData);
        for (const article of cartExtended.article) {
            const config = {
                snapshot: database.order.shared.getSnapshotFromArticle(article)
            };
            await database.resource_has_resource.data.add(
                uuid,
                "order",
                article.uuid,
                "article",
                "article",
                config
            );
        }
    } catch (error) {
        // the order was not made - the stock it took is given back
        try {
            await release(stock.change);
        } catch (releaseError) {
            console.error("unable to give the stock of a failed order back", releaseError);
        }
        throw error;
    }
    if (stock.change.length > 0 || stock.oversold.length > 0) {
        await database.order.data.updateStock(uuid, {
            stock_change: stock.change,
            ...(stock.oversold.length > 0 ? { stock_oversold: true } : {})
        });
    }
    if (stock.oversold.length > 0) {
        await recordEvent({
            resource: "order",
            resource_uuid: uuid,
            event: "oversold",
            data: { article_uuid: stock.oversold }
        });
    }
    if (voucherCode && paid) {
        try {
            await hook["voucher/redeem"](voucherCode, {
                resource: cartExtended.resource,
                resource_uuid: cartExtended.resource_uuid,
                order_uuid: uuid
            });
        } catch (error) {
            console.error(`[order/create-from-cart] the voucher ${voucherCode} of the paid order ${uuid} was not redeemed`, error);
        }
    }
    await hook["cart/delete"](cartUuid, {
        cache_rebuild: false
    });
    await core.cache.core.addResource("order", uuid);
    await core.cache.session.rebuild();
    const order = core.cache.core.getResourceByKey<Order>("order", "uuid", uuid);
    queueOrderMail(order, "order_created");
    return order;
}
