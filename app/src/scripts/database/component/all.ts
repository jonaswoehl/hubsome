import type { ComponentRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<ComponentRaw[] | null> {
    const [rows] = await connection.query<ComponentRaw[]>(
        "SELECT * FROM component"
    );
    return rows.length > 0 ? rows : null;
}
