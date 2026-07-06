import type { ExtensionRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<ExtensionRaw[] | null> {
    const result = await connection.query<ExtensionRaw>(
        "SELECT * FROM extension"
    );
    return result.rows.length > 0 ? result.rows : null;
}
