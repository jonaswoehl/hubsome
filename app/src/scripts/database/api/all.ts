import type { APIRaw, ResourceIdentifier, ResourceUUID } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<APIRaw[] | null> {
    const result = await connection.query<APIRaw>("SELECT * FROM api");
    return result.rows.length > 0 ? result.rows : null;
}

export async function getByResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<APIRaw[] | null> {
    const result = await connection.query<APIRaw>(
        "SELECT * FROM api WHERE resource = $1 AND resource_uuid = $2",
        [resource, resourceUuid]
    );
    return result.rows.length > 0 ? result.rows : null;
}
