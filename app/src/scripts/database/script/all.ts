import type { ScriptRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<ScriptRaw[] | null> {
    const result = await connection.query<ScriptRaw>("SELECT * FROM script");
    return result.rows.length > 0 ? result.rows : null;
}
