import type { OrderRaw, ResourceIdentifier, ResourceUUID } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<OrderRaw[] | null> {
    const result = await connection.query<OrderRaw>('SELECT * FROM "order"');
    return result.rows.length > 0 ? result.rows : null;
}

export async function getByResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<OrderRaw[] | null> {
    const result = await connection.query<OrderRaw>(
        'SELECT * FROM "order" WHERE resource = $1 AND resource_uuid = $2',
        [resource, resourceUuid]
    );
    return result.rows.length > 0 ? result.rows : null;
}
