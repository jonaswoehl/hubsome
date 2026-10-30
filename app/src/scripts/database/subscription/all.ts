import type { SubscriptionRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<SubscriptionRaw[] | null> {
    const result = await connection.query<SubscriptionRaw>("SELECT * FROM subscription ORDER BY created_at DESC");
    return result.rows.length > 0 ? result.rows : null;
}
