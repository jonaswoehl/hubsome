import type { ResourceUUID, SubscriptionInsert, SubscriptionRaw, SubscriptionUpdate } from "@types";

import shared from "@src/scripts/shared/index.js";

import connection from "@src/scripts/database/setup/connection.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

export async function get(subscriptionUuid: ResourceUUID): Promise<SubscriptionRaw | null> {
    const result = await connection.query<SubscriptionRaw>(
        "SELECT * FROM subscription WHERE uuid = $1",
        [subscriptionUuid]
    );
    return result.rows.at(0) ?? null;
}

/** the subscription of an id of a provider - ids are unique per payment method */
export async function getByExternalId(paymentMethodUuid: ResourceUUID, externalId: string): Promise<SubscriptionRaw | null> {
    const result = await connection.query<SubscriptionRaw>(
        "SELECT * FROM subscription WHERE payment_method_uuid = $1 AND external_id = $2",
        [paymentMethodUuid, externalId]
    );
    return result.rows.at(0) ?? null;
}

export async function create(subscriptionData: SubscriptionInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        payment_method_uuid,
        article_uuid,
        resource,
        resource_uuid,
        external_id = null,
        status = "pending",
        paid_until = null,
        config = null
    } = subscriptionData;
    const created_by = getCreatedBy(subscriptionData);
    await connection.query(
        "INSERT INTO subscription (uuid, payment_method_uuid, article_uuid, resource, resource_uuid, external_id, status, paid_until, config, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)",
        [uuid, payment_method_uuid, article_uuid, resource, resource_uuid, external_id, status, paid_until, config ? JSON.stringify(config) : null, created_by]
    );
    return uuid;
}

/** writes the fields it is handed - the ones left out keep their value */
export async function update(subscriptionData: SubscriptionUpdate): Promise<void> {
    const column = ["external_id", "status", "paid_until", "config"] as const;
    const set: string[] = [];
    const value: unknown[] = [];
    for (const name of column) {
        if (subscriptionData[name] === undefined) {
            continue;
        }
        value.push(name === "config" && subscriptionData.config ? JSON.stringify(subscriptionData.config) : subscriptionData[name]);
        set.push(`${name} = $${value.length}`);
    }
    value.push(getUpdatedBy(subscriptionData));
    set.push(`updated_by = $${value.length}`, "updated_at = CURRENT_TIMESTAMP");
    value.push(subscriptionData.uuid);
    await connection.query(`UPDATE subscription SET ${set.join(", ")} WHERE uuid = $${value.length}`, value);
}

export async function remove(subscriptionUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM subscription WHERE uuid = $1", [subscriptionUuid]);
}
