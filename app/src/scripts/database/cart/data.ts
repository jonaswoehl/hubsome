import type {
    CartInsert,
    CartRaw,
    ResourceIdentifier,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function get(cartUuid: ResourceUUID): Promise<CartRaw | null> {
    const [rows] = await connection.query<CartRaw[]>(
        "SELECT * FROM cart WHERE uuid=?",
        [cartUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function getByResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    identifier?: string
): Promise<CartRaw | null> {
    const [rows] = await connection.query<CartRaw[]>(
        "SELECT * FROM cart WHERE resource=? AND resource_uuid=? AND identifier=?",
        [resource, resourceUuid, identifier ?? null]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function create(cartData: CartInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        identifier = null,
        resource,
        resource_uuid
    } = cartData;
    await connection.query(
        "INSERT INTO cart (uuid, identifier, resource_uuid, resource) VALUES (?, ?, ?, ?)",
        [uuid, identifier, resource_uuid, resource]
    );
    return uuid;
}

export async function updateTimestamp(uuid: ResourceUUID): Promise<void> {
    await connection.query("UPDATE cart SET updated_at=NOW() WHERE uuid=?", [
        uuid
    ]);
}

export async function remove(cartUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM cart WHERE uuid=?", [cartUuid]);
}
