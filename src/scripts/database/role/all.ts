import type { RoleRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<RoleRaw[] | null> {
    const [rows] = await connection.query<RoleRaw[]>("SELECT * FROM role");
    return rows.length > 0 ? rows : null;
}
