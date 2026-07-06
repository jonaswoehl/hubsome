import type { BackupRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<BackupRaw[] | null> {
    const result = await connection.query<BackupRaw>("SELECT * FROM backup");
    return result.rows.length > 0 ? result.rows : null;
}
