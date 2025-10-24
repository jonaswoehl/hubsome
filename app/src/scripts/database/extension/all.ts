import type { ExtensionRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<ExtensionRaw[] | null> {
    const [rows] = await connection.query<ExtensionRaw[]>(
        "SELECT * FROM extension"
    );
    return rows.length > 0 ? rows : null;
}
