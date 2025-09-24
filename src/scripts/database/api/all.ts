import type { APIRaw, ResourceIdentifier, ResourceUUID } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<APIRaw[] | null> {
    const [rows] = await connection.query<APIRaw[]>("SELECT * FROM api");
    return rows.length > 0 ? rows : null;
}

export async function getByResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<APIRaw[] | null> {
    const [rows] = await connection.query<APIRaw[]>(
        "SELECT * FROM api WHERE resource=? AND resource_uuid=?",
        [resource, resourceUuid]
    );
    return rows.length > 0 ? rows : null;
}
