import type { ResourceUUID, WebhookInsert, WebhookRaw, WebhookUpdate } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";
import { decrypt, encrypt } from "@src/scripts/shared/password.js";

export async function get(webhookUuid: ResourceUUID): Promise<WebhookRaw | null> {
    const result = await connection.query<WebhookRaw>(
        "SELECT * FROM webhook WHERE uuid = $1",
        [webhookUuid]
    );
    return result.rows.at(0) ?? null;
}

/** the key the deliveries of a webhook are signed with, stored encrypted - it is not part of the cached webhook */
export async function getSecret(webhookUuid: ResourceUUID): Promise<string | null> {
    const result = await connection.query<{ secret: string }>(
        "SELECT secret FROM webhook WHERE uuid = $1",
        [webhookUuid]
    );
    const secret = result.rows.at(0)?.secret;
    return secret ? decrypt(secret) : null;
}

export async function create(webhookData: WebhookInsert & { secret: string }): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        name,
        description = null,
        url,
        method = "post",
        secret,
        event = [],
        active = false
    } = webhookData;
    const created_by = getCreatedBy(webhookData);
    await connection.query(
        "INSERT INTO webhook (uuid, name, description, url, method, secret, event, active, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)",
        [uuid, name, description, url, method, encrypt(secret), JSON.stringify(event), active, created_by]
    );
    return uuid;
}

export async function update(webhookData: WebhookUpdate): Promise<void> {
    const {
        uuid,
        name,
        description = null,
        url,
        method,
        event,
        active = false
    } = webhookData;
    const updated_by = getUpdatedBy(webhookData);
    await connection.query(
        "UPDATE webhook SET name = $1, description = $2, url = $3, method = $4, event = $5, active = $6, updated_by = $7 WHERE uuid = $8",
        [name, description, url, method, JSON.stringify(event), active, updated_by, uuid]
    );
}

export async function updateSecret(webhookUuid: ResourceUUID, secret: string, updatedBy: ResourceUUID | null): Promise<void> {
    await connection.query(
        "UPDATE webhook SET secret = $1, updated_by = $2 WHERE uuid = $3",
        [encrypt(secret), updatedBy, webhookUuid]
    );
}

export async function remove(webhookUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM webhook WHERE uuid = $1", [webhookUuid]);
}
