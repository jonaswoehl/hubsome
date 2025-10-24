import type { CurrencyRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<CurrencyRaw[] | null> {
    const [rows] = await connection.query<CurrencyRaw[]>(
        "SELECT * FROM currency"
    );
    return rows.length > 0 ? rows : null;
}
