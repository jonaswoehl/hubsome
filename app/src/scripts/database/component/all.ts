import type { ComponentRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<ComponentRaw[] | null> {
    const result = await connection.query<ComponentRaw>(
        "SELECT * FROM component"
    );
    return result.rows.length > 0 ? result.rows : null;
}
