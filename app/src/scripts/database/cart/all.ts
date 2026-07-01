import type { CartRaw, ResourceIdentifier, ResourceUUID } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<CartRaw[] | null> {
    const result = await connection.query<CartRaw>("SELECT * FROM cart");
    return result.rows.length > 0 ? result.rows : null;
}

export async function getByResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<CartRaw[] | null> {
    const result = await connection.query<CartRaw>(
        "SELECT * FROM cart WHERE resource = $1 AND resource_uuid = $2",
        [resource, resourceUuid]
    );
    return result.rows.length > 0 ? result.rows : null;
}
