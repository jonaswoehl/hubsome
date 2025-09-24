import type { Session } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<Session[] | null> {
    const [rows] = await connection.query<Session[]>("SELECT * FROM session");
    return rows.length > 0 ? rows : null;
}
