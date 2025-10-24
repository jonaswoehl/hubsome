import type { PolicyRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<PolicyRaw[] | null> {
    const [rows] = await connection.query<PolicyRaw[]>("SELECT * FROM policy");
    return rows.length > 0 ? rows : null;
}
