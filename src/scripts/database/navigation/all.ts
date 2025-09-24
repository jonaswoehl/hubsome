import type { Navigation, NavigationRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<NavigationRaw[] | null> {
    const [rows] = await connection.query<NavigationRaw[]>(
        "SELECT * FROM navigation"
    );
    return rows.length > 0 ? rows : null;
}

export async function getByType(
    type: Navigation["type"]
): Promise<NavigationRaw[] | null> {
    const [rows] = await connection.query<NavigationRaw[]>(
        "SELECT * FROM navigation WHERE type=?",
        [type]
    );
    return rows.length > 0 ? rows : null;
}
