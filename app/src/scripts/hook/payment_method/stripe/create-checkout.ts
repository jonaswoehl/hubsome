import type { Cart, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

import { getStripeMethod, stripeRequest, toMinorUnit } from "./shared.js";
import database from "@src/scripts/database/index.js";
import { releaseCartLocked, releaseReservation, reserveCart, withReservationLock } from "@src/scripts/hook/cart/reservation.js";

export interface StripeCheckout {
    id: string;
    /** where the buyer pays - the page of stripe */
    url: string;
}

/**
 * a checkout of stripe for a cart: the buyer pays on the page of stripe and comes back to `success_url`
 * or `cancel_url`. the order is created when stripe reports the payment (`checkout.session.completed`
 * at the webhook of the payment method) - not on the way back, which a buyer may never take. the stock of the cart is
 * reserved while the checkout is open (31 minutes), see hook/cart/reservation.ts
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
    // one checkout of a cart starts at a time - a second one waits, then ends the first
    return await withReservationLock(cartUuid, async function () {
        const cart = core.cache.core.getResourceByKey<Cart>("cart", "uuid", cartUuid);
        if (!cart?.article?.length) {
            throw "the cart is empty";
        }
        // a second checkout ends the first one, so the cart is not paid twice and does not wait for its own stock
        await releaseCartLocked(cartUuid);
        // an article that can not be bought stops the checkout before the buyer pays
        const reservation = await reserveCart(cart, paymentMethod.uuid);
        let session: { id: string; url: string } | null = null;
        try {
            session = await createSession(cart, paymentMethod, reservation.expires_at, options);
            if (!await database.stock_reservation.data.setCheckout(reservation.uuid, session.id)) {
                throw "the stock of the checkout was given back meanwhile";
            }
            return { id: session.id, url: session.url };
        } catch (error) {
            // no checkout can be paid without its stock
            if (session) {
                await stripeRequest(`/v1/checkout/sessions/${encodeURIComponent(session.id)}/expire`, { payment_method_uuid: paymentMethod.uuid, method: "POST" })
                    .catch(expireError => console.error(`[stripe/create-checkout] the checkout ${session?.id} could not be ended`, expireError));
            }
            await releaseReservation({ uuid: reservation.uuid });
            throw error;
        }
    });
}

async function createSession(
    cart: Cart,
    paymentMethod: ReturnType<typeof getStripeMethod>,
    expiresAt: Date,
    options: { success_url: string; cancel_url: string; locale?: string | null }
): Promise<{ id: string; url: string }> {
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
    return await stripeRequest<{ id: string; url: string }>("/v1/checkout/sessions", {
        method: "POST",
        payment_method_uuid: paymentMethod.uuid,
        param: {
            mode: "payment",
            success_url: options.success_url,
            cancel_url: options.cancel_url,
            client_reference_id: cart.uuid,
            expires_at: Math.floor(expiresAt.getTime() / 1000),
            metadata: {
                hubsome_cart: cart.uuid,
                ...(options.locale ? { hubsome_locale: options.locale } : {})
            },
            ...(coupon ? { discounts: [{ coupon }] } : {}),
            billing_address_collection: "required",
            line_items: (cart.article ?? []).map(function (item) {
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
}
