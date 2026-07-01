import type { TokenRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<TokenRaw[] | null> {
    const result = await connection.query<TokenRaw>("SELECT * FROM token");
    return result.rows.length > 0 ? result.rows : null;
}

export async function clearExpired(): Promise<void> {
    await connection.query("DELETE FROM token WHERE NOW() >= expires_at");
}
