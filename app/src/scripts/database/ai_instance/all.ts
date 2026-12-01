import type { AiInstanceRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<AiInstanceRaw[] | null> {
    const result = await connection.query<AiInstanceRaw>(
        "SELECT * FROM ai_instance"
    );
    return result.rows.length > 0 ? result.rows : null;
}
