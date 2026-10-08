import type { ResourceIdentifier, ResourceUUID, ShareRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<ShareRaw[] | null> {
    const result = await connection.query<ShareRaw>("SELECT * FROM share");
    return result.rows.length > 0 ? result.rows : null;
}

export async function getByFile(
    fileUuid: ResourceUUID
): Promise<ShareRaw[] | null> {
    const result = await connection.query<ShareRaw>(
        "SELECT * FROM share WHERE resource = $1 AND resource_uuid = $2",
        ["file", fileUuid]
    );
    return result.rows.length > 0 ? result.rows : null;
}

/**
 * every share of one resource, oldest first
 */
export async function getByResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<ShareRaw[]> {
    const result = await connection.query<ShareRaw>(
        "SELECT * FROM share WHERE resource = $1 AND resource_uuid = $2 ORDER BY created_at ASC",
        [resource, resourceUuid]
    );
    return result.rows;
}
