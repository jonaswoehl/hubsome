import type { GuestRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<GuestRaw[] | null> {
    const result = await connection.query<GuestRaw>("SELECT * FROM guest");
    return result.rows.length > 0 ? result.rows : null;
}
