import type { TemplateRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<TemplateRaw[] | null> {
    const result = await connection.query<TemplateRaw>(
        "SELECT * FROM template"
    );
    return result.rows.length > 0 ? result.rows : null;
}
