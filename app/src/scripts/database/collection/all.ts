import type { CollectionRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<CollectionRaw[] | null> {
    const result = await connection.query<CollectionRaw>(
        "SELECT * FROM collection"
    );
    return result.rows.length > 0 ? result.rows : null;
}
