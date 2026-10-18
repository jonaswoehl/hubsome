import type {
    PaymentInsert,
    PaymentRaw,
    PaymentUpdate,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

export async function create(
    paymentData: PaymentInsert
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        payment_method_uuid,
        amount,
        config = null,
    } = paymentData;
    const created_by = getCreatedBy(paymentData);
    await connection.query(
        "INSERT INTO payment (uuid, payment_method_uuid, amount, config, created_by) VALUES ($1, $2, $3, $4, $5)",
        [
            uuid,
            payment_method_uuid,
            amount,
            config ? JSON.stringify(config) : null,
            created_by
        ]
    );
    return uuid;
}

export async function get(
    paymentUuid: ResourceUUID
): Promise<PaymentRaw | null> {
    const result = await connection.query<PaymentRaw>(
        "SELECT * FROM payment WHERE uuid = $1",
        [paymentUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function update(paymentData: PaymentUpdate): Promise<void> {
    const {
        uuid,
        payment_method_uuid,
        amount,
        config = null,
    } = paymentData;
    const updated_by = getUpdatedBy(paymentData);
    await connection.query(
        "UPDATE payment SET payment_method_uuid = $1, amount = $2, config = $3, updated_by = $4 WHERE uuid = $5",
        [
            payment_method_uuid,
            amount,
            config ? JSON.stringify(config) : null,
            updated_by,
            uuid
        ]
    );
}
