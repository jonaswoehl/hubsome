import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import { InvoiceConfigInit, PayPalConfigInit } from "./shared.js";
import { encrypt } from "../../shared/password.js";

/**
 *
 * @param {import("@hubsome/types").PaymentMethod} paymentMethodData
 * @returns {Promise<void>}
 */
async function create(paymentMethodData) {
    const {
        uuid = shared.uuid.create(),
        type,
        code,
        name = null,
        description = null,
        business_uuid = null,
        active = false,
        created_by
    } = paymentMethodData;
    let { config } = paymentMethodData;
    switch (type) {
        case "paypal":
            config = new PayPalConfigInit();
            break;
        case "invoice":
            config = new InvoiceConfigInit();
            break;
    }
    if (!created_by) {
        throw "missing created_by";
    }
    await connection.query(
        "INSERT INTO payment_method (uuid, type, code, name, description, business_uuid, config, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            type,
            code,
            name,
            description,
            business_uuid,
            JSON.stringify(config),
            active,
            created_by
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} paymentMethodUuid
 * @returns {Promise<import("@hubsome/types").PaymentMethod | null>}
 */
async function get(paymentMethodUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM payment_method WHERE uuid=?",
        [paymentMethodUuid]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").PaymentMethod} paymentMethodData
 * @returns {Promise<void>}
 */
async function update(paymentMethodData) {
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
    let { config } = paymentMethodData;
    if (!config) {
        switch (type) {
            case "paypal":
                config = new PayPalConfigInit();
                break;
            case "invoice":
                config = new InvoiceConfigInit();
                break;
        }
    }
    switch (type) {
        case "paypal":
            if (config.client_secret) {
                config.client_secret = encrypt(config.client_secret);
            }
            break;
    }
    await connection.query(
        "UPDATE payment_method SET type=?, code=?, name=?, description=?, business_uuid=?, config=?, active=?, updated_by=? WHERE uuid=?",
        [
            type,
            code,
            name,
            description,
            business_uuid,
            config ? JSON.stringify(config) : null,
            active,
            updated_by,
            uuid
        ]
    );
}

export { get, create, update };
