import type { RoleRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<RoleRaw[] | null> {
    const result = await connection.query<RoleRaw>("SELECT * FROM role");
    return result.rows.length > 0 ? result.rows : null;
}
