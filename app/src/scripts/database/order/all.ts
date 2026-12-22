import type { OrderRaw, ResourceIdentifier, ResourceUUID } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import { prefetch } from "./shared.js";

/** 
 * every order - with what `extend` needs of them read at once, see `prefetch` 
 */
export async function get(): Promise<OrderRaw[] | null> {
    const result = await connection.query<OrderRaw>('SELECT * FROM "order"');
    if (result.rows.length === 0) {
        return null;
    }
    await prefetch(result.rows);
    return result.rows;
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
