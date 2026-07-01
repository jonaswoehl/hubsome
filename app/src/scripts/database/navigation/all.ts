import type { Navigation, NavigationRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<NavigationRaw[] | null> {
    const result = await connection.query<NavigationRaw>(
        "SELECT * FROM navigation"
    );
    return result.rows.length > 0 ? result.rows : null;
}

export async function getByType(
    type: Navigation["type"]
): Promise<NavigationRaw[] | null> {
    const result = await connection.query<NavigationRaw>(
        "SELECT * FROM navigation WHERE type = $1",
        [type]
    );
    return result.rows.length > 0 ? result.rows : null;
}
