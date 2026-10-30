import type { ResourceUUID, SubscriptionPlanInsert, SubscriptionPlanRaw } from "@types";

import shared from "@src/scripts/shared/index.js";

import connection from "@src/scripts/database/setup/connection.js";
import { getCreatedBy } from "@src/scripts/shared/issuer.js";

export async function get(subscriptionPlanUuid: ResourceUUID): Promise<SubscriptionPlanRaw | null> {
    const result = await connection.query<SubscriptionPlanRaw>(
        "SELECT * FROM subscription_plan WHERE uuid = $1",
        [subscriptionPlanUuid]
    );
    return result.rows.at(0) ?? null;
}

/** the plans of an article at a payment method, newest first */
export async function getByArticle(paymentMethodUuid: ResourceUUID, articleUuid: ResourceUUID): Promise<SubscriptionPlanRaw[]> {
    const result = await connection.query<SubscriptionPlanRaw>(
        "SELECT * FROM subscription_plan WHERE payment_method_uuid = $1 AND article_uuid = $2 ORDER BY created_at DESC, id DESC",
        [paymentMethodUuid, articleUuid]
    );
    return result.rows;
}

/** the plan of an id of a provider */
export async function getByExternalId(paymentMethodUuid: ResourceUUID, externalId: string): Promise<SubscriptionPlanRaw | null> {
    const result = await connection.query<SubscriptionPlanRaw>(
        "SELECT * FROM subscription_plan WHERE payment_method_uuid = $1 AND external_id = $2",
        [paymentMethodUuid, externalId]
    );
    return result.rows.at(0) ?? null;
}

export async function create(planData: SubscriptionPlanInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        payment_method_uuid,
        article_uuid,
        external_id,
        product_id = null,
        price,
        currency,
        interval_unit,
        interval_count,
        account = null
    } = planData;
    const created_by = getCreatedBy(planData);
    await connection.query(
        "INSERT INTO subscription_plan (uuid, payment_method_uuid, article_uuid, external_id, product_id, price, currency, interval_unit, interval_count, account, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)",
        [uuid, payment_method_uuid, article_uuid, external_id, product_id, price, currency, interval_unit, interval_count, account, created_by]
    );
    return uuid;
}

export async function remove(subscriptionPlanUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM subscription_plan WHERE uuid = $1", [subscriptionPlanUuid]);
}
