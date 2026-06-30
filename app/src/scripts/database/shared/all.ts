import type { ResourceIdentifier } from "@types";
import type { RowDataPacket } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get<T extends RowDataPacket>(
    resourceCode: ResourceIdentifier
): Promise<T[] | null> {
    const [rows] = await connection.query<T[]>("SELECT * FROM ??", [
        resourceCode
    ]);
    return rows.length > 0 ? rows : null;
}

export async function clear(resourceCode: ResourceIdentifier): Promise<void> {
    await connection.query("TRUNCATE ??", [resourceCode]);
}
