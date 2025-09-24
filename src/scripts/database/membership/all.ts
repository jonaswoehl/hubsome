import type { MembershipRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<MembershipRaw[] | null> {
    const [rows] = await connection.query<MembershipRaw[]>(
        "SELECT * FROM membership ORDER BY name ASC"
    );
    return rows.length > 0 ? rows : null;
}
