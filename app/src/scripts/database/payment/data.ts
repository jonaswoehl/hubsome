import type {
    PaymentInsert,
    PaymentRaw,
    PaymentUpdate,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function create(
    paymentData: PaymentInsert
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        payment_method_uuid,
        amount,
        config = null,
        created_by
    } = paymentData;
    await connection.query(
        "INSERT INTO payment (uuid, payment_method_uuid, amount, config, created_by) VALUES (?, ?, ?, ?, ?)",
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
    const [rows] = await connection.query<PaymentRaw[]>(
        "SELECT * FROM payment WHERE uuid=?",
        [paymentUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function update(paymentData: PaymentUpdate): Promise<void> {
    const {
        uuid,
        payment_method_uuid,
        amount,
        config = null,
        updated_by
    } = paymentData;
    await connection.query(
        "UPDATE payment SET payment_method_uuid=?, amount=?, config=?, updated_by=? WHERE uuid=?",
        [
            payment_method_uuid,
            amount,
            config ? JSON.stringify(config) : null,
            updated_by,
            uuid
        ]
    );
}
