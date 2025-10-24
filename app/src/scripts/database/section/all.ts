import type { SectionRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<SectionRaw[] | null> {
    const [rows] = await connection.query<SectionRaw[]>(
        "SELECT * FROM section"
    );
    return rows.length > 0 ? rows : null;
}
