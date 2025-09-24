import type { GlobalRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<GlobalRaw[] | null> {
    const [rows] = await connection.query<GlobalRaw[]>("SELECT * FROM global");
    return rows.length > 0 ? rows : null;
}
