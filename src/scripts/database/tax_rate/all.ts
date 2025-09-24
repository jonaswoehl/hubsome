import type { TaxRateRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<TaxRateRaw[] | null> {
    const [rows] = await connection.query<TaxRateRaw[]>(
        "SELECT * FROM tax_rate"
    );
    return rows.length > 0 ? rows : null;
}
