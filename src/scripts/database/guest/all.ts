import type { GuestRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<GuestRaw[] | null> {
    const [rows] = await connection.query<GuestRaw[]>("SELECT * FROM guest");
    return rows.length > 0 ? rows : null;
}
