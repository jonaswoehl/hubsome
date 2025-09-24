import type { Cookie, CookieRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<CookieRaw[] | null> {
    const [rows] = await connection.query<CookieRaw[]>("SELECT * FROM cookie");
    return rows.length > 0 ? rows : null;
}

export async function getByType(
    type: Cookie["type"]
): Promise<CookieRaw[] | null> {
    const [rows] = await connection.query<CookieRaw[]>(
        "SELECT * FROM cookie WHERE type=?",
        [type]
    );
    return rows.length > 0 ? rows : null;
}
