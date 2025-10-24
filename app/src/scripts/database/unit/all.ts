import type { UnitRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<UnitRaw[] | null> {
    const [rows] = await connection.query<UnitRaw[]>("SELECT * FROM unit");
    return rows.length > 0 ? rows : null;
}
