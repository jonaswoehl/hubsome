import type { Cookie, CookieRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<CookieRaw[] | null> {
    const result = await connection.query<CookieRaw>("SELECT * FROM cookie");
    return result.rows.length > 0 ? result.rows : null;
}

export async function getByType(
    type: Cookie["type"]
): Promise<CookieRaw[] | null> {
    const result = await connection.query<CookieRaw>(
        "SELECT * FROM cookie WHERE type = $1",
        [type]
    );
    return result.rows.length > 0 ? result.rows : null;
}
