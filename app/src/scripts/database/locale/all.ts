import type { LocaleRaw, ResourceIdentifier, ResourceUUID } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<LocaleRaw[] | null> {
    const [rows] = await connection.query<LocaleRaw[]>("SELECT * FROM locale");
    return rows.length > 0 ? rows : null;
}

export async function getByResource(
    resourceUuid: ResourceUUID,
    resource: ResourceIdentifier
): Promise<LocaleRaw[] | null> {
    const [rows] = await connection.query<LocaleRaw[]>(
        "SELECT * FROM locale WHERE resource=? AND resource_uuid=?",
        [resource, resourceUuid]
    );
    return rows.length > 0 ? rows : null;
}
