import type {
    PaymentMethod,
    PaymentMethodInsert,
    PaymentMethodRaw,
    PaymentMethodUpdate,
    ResourceUUID
} from "@types";

import setup from "@src/scripts/database/payment_method/setup.js";
import { toEditorColumnValue } from "@src/scripts/editor/editor.js";
import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import {
    InvoiceConfigInit,
    PayPalConfigInit,
    StripeConfigInit
} from "@src/scripts/database/payment_method/shared.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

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
    } = paymentMethodData;
    const created_by = getCreatedBy(paymentMethodData);
    let config: PaymentMethod["config"];
    switch (paymentMethodData.type) {
        case "paypal":
            config = new PayPalConfigInit();
            break;
        case "stripe":
            config = new StripeConfigInit();
            break;
        case "invoice":
            config = new InvoiceConfigInit();
            break;
    }
    await connection.query(
        "INSERT INTO payment_method (uuid, type, code, name, description, business_uuid, config, active, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)",
        [
            uuid,
            paymentMethodData.type,
            code,
            name,
            toEditorColumnValue(setup.column, "description", description),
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
    const result = await connection.query<PaymentMethodRaw>(
        "SELECT * FROM payment_method WHERE uuid = $1",
        [paymentMethodUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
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
    } = paymentMethodData;
    const updated_by = getUpdatedBy(paymentMethodData);
    let config: PaymentMethod["config"];
    if (!paymentMethodData.config) {
        switch (paymentMethodData.type) {
            case "paypal":
                config = new PayPalConfigInit();
                break;
            case "stripe":
                config = new StripeConfigInit();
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
        case "stripe":
            // a copy - the caller's object (e.g. from the cache) keeps the plain secrets
            config = { ...paymentMethodData.config };
            if (config.secret_key) {
                config.secret_key = shared.password.encrypt(config.secret_key);
            }
            if (config.webhook_secret) {
                config.webhook_secret = shared.password.encrypt(config.webhook_secret);
            }
            break;
        case "invoice":
            config = paymentMethodData.config;
            break;
    }
    await connection.query(
        "UPDATE payment_method SET type = $1, code = $2, name = $3, description = $4, business_uuid = $5, config = $6, active = $7, updated_by = $8 WHERE uuid = $9",
        [
            paymentMethodData.type,
            code,
            name,
            toEditorColumnValue(setup.column, "description", description),
            business_uuid,
            JSON.stringify(config),
            active,
            updated_by,
            uuid
        ]
    );
}

export async function remove(paymentMethodUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM payment_method WHERE uuid = $1", [paymentMethodUuid]);
}
