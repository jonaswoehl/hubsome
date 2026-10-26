import type { ResourceUUID, WebhookDeliveryInsert, WebhookDeliveryRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function get(deliveryUuid: ResourceUUID): Promise<WebhookDeliveryRaw | null> {
    const result = await connection.query<WebhookDeliveryRaw>(
        "SELECT * FROM webhook_delivery WHERE uuid = $1",
        [deliveryUuid]
    );
    return result.rows.at(0) ?? null;
}

export async function create(deliveryData: WebhookDeliveryInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        webhook_uuid,
        event_uuid = null,
        event,
        success,
        status = null,
        error = null,
        attempt,
        duration = null
    } = deliveryData;
    await connection.query(
        "INSERT INTO webhook_delivery (uuid, webhook_uuid, event_uuid, event, success, status, error, attempt, duration) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)",
        [uuid, webhook_uuid, event_uuid, event, success, status, error ? error.slice(0, 500) : null, attempt, duration]
    );
    return uuid;
}
