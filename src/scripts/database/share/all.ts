import type { ResourceUUID, ShareRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<ShareRaw[] | null> {
    const [rows] = await connection.query<ShareRaw[]>("SELECT * FROM share");
    return rows.length > 0 ? rows : null;
}

export async function getByFile(
    fileUuid: ResourceUUID
): Promise<ShareRaw[] | null> {
    const [rows] = await connection.query<ShareRaw[]>(
        "SELECT * FROM share WHERE resource=? AND resource_uuid=?",
        ["file", fileUuid]
    );
    return rows.length > 0 ? rows : null;
}
