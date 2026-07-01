import type { CurrencyRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<CurrencyRaw[] | null> {
    const result = await connection.query<CurrencyRaw>(
        "SELECT * FROM currency"
    );
    return result.rows.length > 0 ? result.rows : null;
}
