import type { CollectionRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<CollectionRaw[] | null> {
    const [rows] = await connection.query<CollectionRaw[]>(
        "SELECT * FROM collection"
    );
    return rows.length > 0 ? rows : null;
}
