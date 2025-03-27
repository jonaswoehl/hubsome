import connection from "../setup/connection.js";
import { create as createUuid } from "../../shared/uuid.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} taxRateUuid
 * @returns {Promise<import("@hubsome/types").TaxRate | null>}
 */
async function get(taxRateUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM tax_rate WHERE uuid=?",
        [taxRateUuid]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").TaxRate} taxRateData
 * @returns {Promise<void>}
 */
async function create(taxRateData) {
    const { uuid = createUuid(), name, rate, created_by } = taxRateData;
    await connection.query(
        "INSERT INTO tax_rate (uuid, name, rate, created_by) VALUES (?, ?, ?, ?)",
        [uuid, name, rate, created_by]
    );
}

/**
 *
 * @param {import("@hubsome/types").TaxRate} taxRateData
 * @returns {Promise<void>}
 */
async function update(taxRateData) {
    const { uuid, name, rate, updated_by } = taxRateData;
    await connection.query(
        "UPDATE tax_rate SET name=?, rate=?, updated_by=? WHERE uuid=?",
        [name, rate, updated_by, uuid]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} uuid
 * @returns {Promise<void>}
 */
async function remove(uuid) {
    await connection.query("DELETE FROM tax_rate WHERE uuid=?", [uuid]);
}

export { get, create, update, remove };
