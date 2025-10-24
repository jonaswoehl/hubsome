import type { ScriptRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<ScriptRaw[] | null> {
    const [rows] = await connection.query<ScriptRaw[]>("SELECT * FROM script");
    return rows.length > 0 ? rows : null;
}
