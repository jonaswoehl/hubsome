import type { Cart, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

import { getStripeMethod, stripeRequest, toMinorUnit } from "./shared.js";
import check from "@src/scripts/hook/article/stock/check.js";
import { fromArticle } from "@src/scripts/hook/article/stock/shared.js";

export interface StripeCheckout {
    id: string;
    /** where the buyer pays - the page of stripe */
    url: string;
}

/**
 * a checkout of stripe for a cart: the buyer pays on the page of stripe and comes back to `success_url`
 * or `cancel_url`. the order is created when stripe reports the payment (`checkout.session.completed`
 * at the webhook of the payment method) - not on the way back, which a buyer may never take
 */
export default async function (
    cartUuid: ResourceUUID,
    options: {
        payment_method_uuid?: ResourceUUID | null;
        success_url: string;
        cancel_url: string;
        /** the language of the buyer - the order and its mails are written in it */
        locale?: string | null;
    }
): Promise<StripeCheckout> {
    const paymentMethod = getStripeMethod(options.payment_method_uuid);
    const cart = core.cache.core.getResourceByKey<Cart>("cart", "uuid", cartUuid);
    if (!cart?.article?.length) {
        throw "the cart is empty";
    }
    // an article that can not be bought stops the checkout before the buyer pays - see hook/article/stock/
    check(fromArticle(cart.article));
    const currency = paymentMethod.config.currency || "eur";
    // the discount of the voucher of the cart: a coupon of stripe for this checkout alone, the gross amount off
    let coupon: string | null = null;
    if (cart.total.discount && cart.total.discount.gross > 0) {
        const created = await stripeRequest<{ id: string }>("/v1/coupons", {
            method: "POST",
            payment_method_uuid: paymentMethod.uuid,
            param: {
                amount_off: toMinorUnit(cart.total.discount.gross),
                currency,
                duration: "once",
                max_redemptions: 1,
                name: String(cart.voucher?.code ?? "Voucher").slice(0, 40),
                metadata: { hubsome_cart: cart.uuid }
            }
        });
        coupon = created.id;
    }
    const session = await stripeRequest<{ id: string; url: string }>("/v1/checkout/sessions", {
        method: "POST",
        payment_method_uuid: paymentMethod.uuid,
        param: {
            mode: "payment",
            success_url: options.success_url,
            cancel_url: options.cancel_url,
            client_reference_id: cart.uuid,
            metadata: {
                hubsome_cart: cart.uuid,
                ...(options.locale ? { hubsome_locale: options.locale } : {})
            },
            ...(coupon ? { discounts: [{ coupon }] } : {}),
            billing_address_collection: "required",
            line_items: cart.article.map(function (item) {
                // the price of an article is net, stripe takes what the buyer pays - tax included
                const gross = Number(item.price_sales) * (1 + Number(item.tax_rate?.rate ?? 0) / 100);
                return {
                    quantity: Number(item.amount ?? 1),
                    price_data: {
                        currency,
                        unit_amount: toMinorUnit(gross),
                        product_data: { name: String(item.name).slice(0, 250) }
                    }
                };
            })
        }
    });
    return { id: session.id, url: session.url };
}
