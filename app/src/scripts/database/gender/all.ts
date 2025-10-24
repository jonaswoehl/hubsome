import type { GenderRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<GenderRaw[] | null> {
    const [rows] = await connection.query<GenderRaw[]>("SELECT * FROM gender");
    return rows.length > 0 ? rows : null;
}
