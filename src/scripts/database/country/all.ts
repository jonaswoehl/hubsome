import type { CountryRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<CountryRaw[] | null> {
    const [rows] = await connection.query<CountryRaw[]>(
        "SELECT * FROM country"
    );
    return rows.length > 0 ? rows : null;
}
