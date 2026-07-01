import type { UnitRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<UnitRaw[] | null> {
    const result = await connection.query<UnitRaw>("SELECT * FROM unit");
    return result.rows.length > 0 ? result.rows : null;
}
