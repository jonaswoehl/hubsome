import type { PromotionRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<PromotionRaw[] | null> {
    const result = await connection.query<PromotionRaw>(
        "SELECT * FROM promotion"
    );
    return result.rows.length > 0 ? result.rows : null;
}
