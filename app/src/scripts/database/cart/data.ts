import type {
    CartInsert,
    CartRaw,
    ResourceIdentifier,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function get(cartUuid: ResourceUUID): Promise<CartRaw | null> {
    const result = await connection.query<CartRaw>(
        "SELECT * FROM cart WHERE uuid = $1",
        [cartUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function getByResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    identifier?: string
): Promise<CartRaw | null> {
    const result = await connection.query<CartRaw>(
        "SELECT * FROM cart WHERE resource = $1 AND resource_uuid = $2 AND identifier = $3",
        [resource, resourceUuid, identifier ?? null]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function create(cartData: CartInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        identifier = null,
        resource,
        resource_uuid
    } = cartData;
    await connection.query(
        "INSERT INTO cart (uuid, identifier, resource_uuid, resource) VALUES ($1, $2, $3, $4)",
        [uuid, identifier, resource_uuid, resource]
    );
    return uuid;
}

/** 
 * the voucher entered for the cart - `null` takes it out 
 */
export async function setVoucher(cartUuid: ResourceUUID, voucherUuid: ResourceUUID | null): Promise<void> {
    await connection.query("UPDATE cart SET voucher_uuid = $1, updated_at = NOW() WHERE uuid = $2", [
        voucherUuid,
        cartUuid
    ]);
}

export async function updateTimestamp(uuid: ResourceUUID): Promise<void> {
    await connection.query("UPDATE cart SET updated_at=NOW() WHERE uuid = $1", [
        uuid
    ]);
}

export async function remove(cartUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM cart WHERE uuid = $1", [cartUuid]);
}
