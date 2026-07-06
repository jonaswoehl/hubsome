import type { ResourceRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<ResourceRaw[] | null> {
    const result = await connection.query<ResourceRaw>(
        "SELECT * FROM resource"
    );
    return result.rows.length > 0 ? result.rows : null;
}
