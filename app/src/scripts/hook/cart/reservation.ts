import type { Cart, ResourceUUID, StockChange, StockReservationRaw } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import { transaction } from "@src/scripts/database/setup/connection.js";
import { stripeRequest } from "@src/scripts/hook/payment_method/stripe/shared.js";
import release from "@src/scripts/hook/article/stock/release.js";
import reserve from "@src/scripts/hook/article/stock/reserve.js";
import { fromArticle, getArticle, sum } from "@src/scripts/hook/article/stock/shared.js";
import { StatusError } from "@src/scripts/shared/status.js";

/**
 * the stock of a cart while its buyer pays on the page of a provider (stripe): it is taken when the checkout starts, so
 * nobody else can buy the last article meanwhile, and
 *
 * - goes into the order when the payment arrives (`takeForOrder`) - or, for a payment that takes days, when the checkout
 *   is completed: the order is made then and waits for the payment
 * - comes back when the checkout expires at the provider, when its payment failed, or when the buyer returns and changes
 *   the cart or pays another way - the checkout is ended at the provider then, so it can not be paid anymore
 */

/** how long a checkout stays open - stripe takes 30 minutes at least, counted by its own clock */
export const checkoutMinutes = 31;

/** how long after its end a reservation is kept - for a notification that arrives late */
const graceMinutes = 10;

/**
 * runs one change of the reservations of a cart (or the notices of a checkout) at a time - on every instance: an
 * advisory lock of the database, held until `run` is done. never nested for the same key
 */
export async function withReservationLock<T>(key: string, run: () => Promise<T>): Promise<T> {
    return await transaction(async function (client) {
        await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`stock_reservation:${key}`]);
        return await run();
    });
}

/**
 * takes the stock of a cart for a checkout that starts - throws a `StockError` if an article can not be bought
 */
export async function reserveCart(cart: Cart, paymentMethodUuid: ResourceUUID): Promise<{ uuid: ResourceUUID; expires_at: Date }> {
    const expiresAt = new Date(Date.now() + checkoutMinutes * 60 * 1000);
    const { change } = await reserve(fromArticle(cart.article));
    try {
        const uuid = await database.stock_reservation.data.create({
            cart_uuid: cart.uuid,
            payment_method_uuid: paymentMethodUuid,
            stock_change: change,
            expires_at: expiresAt
        });
        return { uuid, expires_at: expiresAt };
    } catch (error) {
        await release(change);
        throw error;
    }
}

/**
 * gives back the stock of a reservation, by its uuid or its checkout - nothing if it is gone already
 */
export async function releaseReservation(where: { uuid: ResourceUUID } | { checkout_id: string }): Promise<boolean> {
    const reservation = await database.stock_reservation.data.take(where);
    if (!reservation) {
        return false;
    }
    await release(reservation.stock_change);
    return true;
}

/**
 * ends the checkout at the provider - returns whether it can not be paid anymore
 */
async function endCheckout(reservation: StockReservationRaw): Promise<boolean> {
    // a checkout that was never created - one that is being created holds the lock of the cart until it has its id
    if (!reservation.checkout_id) {
        return true;
    }
    const path = `/v1/checkout/sessions/${encodeURIComponent(reservation.checkout_id)}`;
    const option = { payment_method_uuid: reservation.payment_method_uuid };
    try {
        await stripeRequest(`${path}/expire`, { ...option, method: "POST" });
        return true;
    } catch (error) {
        // only an open one can be ended - it was paid or has expired in the meantime
        const { status } = await stripeRequest<{ status?: string }>(path, option);
        if (status === "complete") {
            throw new StatusError(409, "checkout_paid", "the cart is paid already, its order is on the way");
        }
        return status === "expired";
    }
}

/**
 * frees the stock a cart holds for a checkout, before the cart is changed or paid another way. throws a 409
 * `checkout_paid` when the checkout was completed - its order is about to be made of the cart
 */
export async function releaseCart(cartUuid: ResourceUUID): Promise<void> {
    await withReservationLock(cartUuid, () => releaseCartLocked(cartUuid));
}

/**
 * `releaseCart` within the lock of the cart, see `withReservationLock`
 */
export async function releaseCartLocked(cartUuid: ResourceUUID): Promise<void> {
    for (const reservation of await database.stock_reservation.data.getByCart(cartUuid)) {
        let ended = false;
        try {
            ended = await endCheckout(reservation);
        } catch (error) {
            if (error instanceof StatusError) {
                throw error;
            }
            // the provider does not answer - the checkout could still be paid, so its stock stays reserved
            console.error(`[cart/reservation] the checkout ${reservation.checkout_id} could not be ended`, error);
        }
        if (ended) {
            await releaseReservation({ uuid: reservation.uuid });
        }
    }
}

/**
 * the stock of a paid checkout for its order: what was reserved, if it is what the cart holds - otherwise it is given
 * back and null, the order takes its stock itself then (`oversell`)
 */
export async function takeForOrder(checkoutId: string, cart: Cart): Promise<StockChange[] | null> {
    const reservation = await database.stock_reservation.data.take({ checkout_id: checkoutId });
    if (!reservation) {
        return null;
    }
    const reserved = sum(reservation.stock_change);
    const needed = fromArticle(cart.article).filter(item => getArticle(item.uuid)?.stock_managed);
    const same = reserved.length === needed.length
        && needed.every(item => reserved.some(entry => entry.uuid === item.uuid && entry.amount === item.amount));
    if (!same) {
        await release(reservation.stock_change);
        return null;
    }
    return reservation.stock_change;
}

/**
 * gives back what expired without a notification of the provider - runs every minute
 */
export async function releaseExpired(): Promise<void> {
    for (const reservation of await database.stock_reservation.data.takeExpired(graceMinutes)) {
        try {
            await release(reservation.stock_change);
        } catch (error) {
            console.error(`[cart/reservation] the stock of the checkout ${reservation.checkout_id} was not given back`, error, reservation.stock_change);
        }
    }
}
