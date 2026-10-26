import type { ResourceUUID, WebhookDeliveryRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<WebhookDeliveryRaw[] | null> {
    const result = await connection.query<WebhookDeliveryRaw>("SELECT * FROM webhook_delivery");
    return result.rows.length > 0 ? result.rows : null;
}

/** the latest deliveries of a webhook, the newest first */
export async function getByWebhook(webhookUuid: ResourceUUID, limit = 25): Promise<WebhookDeliveryRaw[]> {
    const result = await connection.query<WebhookDeliveryRaw>(
        "SELECT * FROM webhook_delivery WHERE webhook_uuid = $1 ORDER BY created_at DESC, id DESC LIMIT $2",
        [webhookUuid, limit]
    );
    return result.rows;
}

export async function removeByWebhook(webhookUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM webhook_delivery WHERE webhook_uuid = $1", [webhookUuid]);
}

export async function removeOlderThan(days: number): Promise<number> {
    const result = await connection.query(
        "DELETE FROM webhook_delivery WHERE created_at < (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - make_interval(days => $1)",
        [days]
    );
    return result.rowCount ?? 0;
}
