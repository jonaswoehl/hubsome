import type { TemplateRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<TemplateRaw[] | null> {
    const [rows] = await connection.query<TemplateRaw[]>(
        "SELECT * FROM template"
    );
    return rows.length > 0 ? rows : null;
}
