import type { CartRaw, ResourceIdentifier, ResourceUUID } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<CartRaw[] | null> {
    const [rows] = await connection.query<CartRaw[]>("SELECT * FROM cart");
    return rows.length > 0 ? rows : null;
}

export async function getByResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<CartRaw[] | null> {
    const [rows] = await connection.query<CartRaw[]>(
        "SELECT * FROM cart WHERE resource=? AND resource_uuid=?",
        [resource, resourceUuid]
    );
    return rows.length > 0 ? rows : null;
}
