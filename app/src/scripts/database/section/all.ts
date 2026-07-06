import type { SectionRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<SectionRaw[] | null> {
    const result = await connection.query<SectionRaw>(
        "SELECT * FROM section"
    );
    return result.rows.length > 0 ? result.rows : null;
}
