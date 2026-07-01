import type { ResourceUUID, ShareRaw } from "@types";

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
