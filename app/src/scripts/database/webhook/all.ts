import type { WebhookRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<WebhookRaw[] | null> {
    const result = await connection.query<WebhookRaw>("SELECT * FROM webhook");
    return result.rows.length > 0 ? result.rows : null;
}
