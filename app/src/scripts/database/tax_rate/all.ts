import type { TaxRateRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<TaxRateRaw[] | null> {
    const result = await connection.query<TaxRateRaw>(
        "SELECT * FROM tax_rate"
    );
    return result.rows.length > 0 ? result.rows : null;
}
