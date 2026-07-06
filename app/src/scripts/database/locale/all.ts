import type { LocaleRaw, ResourceIdentifier, ResourceUUID } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<LocaleRaw[] | null> {
    const result = await connection.query<LocaleRaw>("SELECT * FROM locale");
    return result.rows.length > 0 ? result.rows : null;
}

export async function getByResource(
    resourceUuid: ResourceUUID,
    resource: ResourceIdentifier
): Promise<LocaleRaw[] | null> {
    const result = await connection.query<LocaleRaw>(
        "SELECT * FROM locale WHERE resource = $1 AND resource_uuid = $2",
        [resource, resourceUuid]
    );
    return result.rows.length > 0 ? result.rows : null;
}
