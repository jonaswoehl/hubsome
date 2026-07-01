import type { PolicyRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<PolicyRaw[] | null> {
    const result = await connection.query<PolicyRaw>("SELECT * FROM policy");
    return result.rows.length > 0 ? result.rows : null;
}
