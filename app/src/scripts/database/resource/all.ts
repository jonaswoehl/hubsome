import type { ResourceRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<ResourceRaw[] | null> {
    const [rows] = await connection.query<ResourceRaw[]>(
        "SELECT * FROM resource"
    );
    return rows.length > 0 ? rows : null;
}
