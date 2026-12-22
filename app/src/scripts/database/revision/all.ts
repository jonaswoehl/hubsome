import type { RevisionRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<RevisionRaw[] | null> {
    const result = await connection.query<RevisionRaw>("SELECT * FROM revision ORDER BY id");
    return result.rows.length > 0 ? result.rows : null;
}
