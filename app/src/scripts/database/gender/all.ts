import type { GenderRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<GenderRaw[] | null> {
    const result = await connection.query<GenderRaw>("SELECT * FROM gender");
    return result.rows.length > 0 ? result.rows : null;
}
