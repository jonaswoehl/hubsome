import type { CountryRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<CountryRaw[] | null> {
    const result = await connection.query<CountryRaw>(
        "SELECT * FROM country"
    );
    return result.rows.length > 0 ? result.rows : null;
}
