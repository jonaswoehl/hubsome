import type { OrderRaw, ResourceIdentifier, ResourceUUID } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<OrderRaw[] | null> {
    const [rows] = await connection.query<OrderRaw[]>("SELECT * FROM `order`");
    return rows.length > 0 ? rows : null;
}

export async function getByResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<OrderRaw[] | null> {
    const [rows] = await connection.query<OrderRaw[]>(
        "SELECT * FROM `order` WHERE resource=? AND resource_uuid=?",
        [resource, resourceUuid]
    );
    return rows.length > 0 ? rows : null;
}
