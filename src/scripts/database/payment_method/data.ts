import type {
    PaymentMethod,
    PaymentMethodInsert,
    PaymentMethodRaw,
    PaymentMethodUpdate,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import {
    InvoiceConfigInit,
    PayPalConfigInit
} from "@src/scripts/database/payment_method/shared.js";

export async function create(
    paymentMethodData: PaymentMethodInsert
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        code,
        name = null,
        description = null,
        business_uuid = null,
        active = false,
        created_by
    } = paymentMethodData;
    let config: PaymentMethod["config"];
    switch (paymentMethodData.type) {
        case "paypal":
            config = new PayPalConfigInit();
            break;
        case "invoice":
            config = new InvoiceConfigInit();
            break;
    }
    await connection.query(
        "INSERT INTO payment_method (uuid, type, code, name, description, business_uuid, config, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            paymentMethodData.type,
            code,
            name,
            description,
            business_uuid,
            JSON.stringify(config),
            active,
            created_by
        ]
    );
    return uuid;
}

export async function get(
    paymentMethodUuid: ResourceUUID
): Promise<PaymentMethodRaw | null> {
    const [rows] = await connection.query<PaymentMethodRaw[]>(
        "SELECT * FROM payment_method WHERE uuid=?",
        [paymentMethodUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function update(
    paymentMethodData: PaymentMethodUpdate
): Promise<void> {
    const {
        uuid,
        type,
        code,
        name,
        description = null,
        business_uuid = null,
        active = false,
        updated_by
    } = paymentMethodData;
    let config: PaymentMethod["config"];
    if (!paymentMethodData.config) {
        switch (paymentMethodData.type) {
            case "paypal":
                config = new PayPalConfigInit();
                break;
            case "invoice":
                config = new InvoiceConfigInit();
                break;
            default:
                throw `invalid type ${type}`;
        }
    }
    switch (paymentMethodData.type) {
        case "paypal":
            config = paymentMethodData.config;
            if (config.client_secret) {
                config.client_secret = shared.password.encrypt(
                    config.client_secret
                );
            }
            break;
        case "invoice":
            config = paymentMethodData.config;
            break;
    }
    await connection.query(
        "UPDATE payment_method SET type=?, code=?, name=?, description=?, business_uuid=?, config=?, active=?, updated_by=? WHERE uuid=?",
        [
            paymentMethodData.type,
            code,
            name,
            description,
            business_uuid,
            JSON.stringify(config),
            active,
            updated_by,
            uuid
        ]
    );
}
