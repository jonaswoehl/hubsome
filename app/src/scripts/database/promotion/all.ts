import type { PromotionRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<PromotionRaw[] | null> {
    const [rows] = await connection.query<PromotionRaw[]>(
        "SELECT * FROM promotion"
    );
    return rows.length > 0 ? rows : null;
}
