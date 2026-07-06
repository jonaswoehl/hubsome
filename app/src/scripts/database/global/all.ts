import type { GlobalRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<GlobalRaw[] | null> {
    const result = await connection.query<GlobalRaw>("SELECT * FROM global");
    return result.rows.length > 0 ? result.rows : null;
}
