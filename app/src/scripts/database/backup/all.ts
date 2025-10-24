import type { BackupRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<BackupRaw[] | null> {
    const [rows] = await connection.query<BackupRaw[]>("SELECT * FROM backup");
    return rows.length > 0 ? rows : null;
}
