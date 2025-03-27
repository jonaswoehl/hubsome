import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 *
 * @param {import("@hubsome/types").Payment} paymentData
 * @returns {Promise<void>}
 */
async function create(paymentData) {
    const {
        uuid = shared.uuid.create(),
        payment_method_uuid,
        amount,
        config = null,
        created_by
    } = paymentData;
    if (!created_by) {
        throw "missing created_by";
    }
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
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} paymentUuid
 * @returns {Promise<import("@hubsome/types").Payment | null>}
 */
async function get(paymentUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM payment WHERE uuid=?",
        [paymentUuid]
    );
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @param {import("@hubsome/types").Payment} paymentData
 * @returns {Promise<void>}
 */
async function update(paymentData) {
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

export { get, create, update };
