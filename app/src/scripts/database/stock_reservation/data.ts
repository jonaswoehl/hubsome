import type { ResourceUUID, StockReservationRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function get(reservationUuid: ResourceUUID): Promise<StockReservationRaw | null> {
    const result = await connection.query<StockReservationRaw>("SELECT * FROM stock_reservation WHERE uuid = $1", [reservationUuid]);
    return result.rows.at(0) ?? null;
}

/** 
 * the stock a cart holds for its checkouts - not the checkouts whose order was made already 
 */
export async function getByCart(cartUuid: ResourceUUID): Promise<StockReservationRaw[]> {
    const result = await connection.query<StockReservationRaw>(
        "SELECT * FROM stock_reservation WHERE cart_uuid = $1 AND order_uuid IS NULL",
        [cartUuid]
    );
    return result.rows;
}

export async function create(
    data: Pick<StockReservationRaw, "cart_uuid" | "payment_method_uuid" | "stock_change" | "expires_at">
        & Partial<Pick<StockReservationRaw, "checkout_id" | "order_uuid">>
): Promise<ResourceUUID> {
    const uuid = shared.uuid.create();
    await connection.query(
        "INSERT INTO stock_reservation (uuid, cart_uuid, payment_method_uuid, checkout_id, order_uuid, stock_change, expires_at) VALUES ($1, $2, $3, $4, $5, $6, $7)",
        [uuid, data.cart_uuid, data.payment_method_uuid, data.checkout_id ?? null, data.order_uuid ?? null, JSON.stringify(data.stock_change), data.expires_at]
    );
    return uuid;
}

/** 
 * @returns false when the reservation is gone - it was given back meanwhile 
 */
export async function setCheckout(reservationUuid: ResourceUUID, checkoutId: string): Promise<boolean> {
    const result = await connection.query("UPDATE stock_reservation SET checkout_id = $1 WHERE uuid = $2", [checkoutId, reservationUuid]);
    return !!result.rowCount;
}

/**
 * takes a reservation out - whoever gets the row back decides about its stock, so it is never given back twice
 */
export async function take(where: { uuid: ResourceUUID } | { checkout_id: string }): Promise<StockReservationRaw | null> {
    const [column, value] = "uuid" in where ? ["uuid", where.uuid] : ["checkout_id", where.checkout_id];
    const result = await connection.query<StockReservationRaw>(
        `DELETE FROM stock_reservation WHERE ${column} = $1 AND order_uuid IS NULL RETURNING *`,
        [value]
    );
    return result.rows.at(0) ?? null;
}

/** 
 * the ones past their end for some minutes - a notification of a payment made in the last second may still come 
 */
export async function takeExpired(graceMinutes: number): Promise<StockReservationRaw[]> {
    const result = await connection.query<StockReservationRaw>(
        "DELETE FROM stock_reservation WHERE order_uuid IS NULL AND expires_at < CURRENT_TIMESTAMP - make_interval(mins => $1) RETURNING *",
        [graceMinutes]
    );
    return result.rows;
}

/** 
 * the order made of a checkout whose payment takes days (e.g. a direct debit) - null for any other checkout 
 */
export async function getOrderCheckout(checkoutId: string): Promise<StockReservationRaw | null> {
    const result = await connection.query<StockReservationRaw>(
        "SELECT * FROM stock_reservation WHERE checkout_id = $1 AND order_uuid IS NOT NULL",
        [checkoutId]
    );
    return result.rows.at(0) ?? null;
}

/** 
 * the payment of the order of a checkout arrived or failed - the checkout is forgotten 
 */
export async function removeOrderCheckout(checkoutId: string): Promise<void> {
    await connection.query("DELETE FROM stock_reservation WHERE checkout_id = $1 AND order_uuid IS NOT NULL", [checkoutId]);
}
