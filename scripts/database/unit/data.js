import connection from "../setup/connection.js";
import { create as createUuid } from "../../shared/uuid.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} unitUuid
 * @returns {Promise<import("@hubsome/types").Unit>}
 */
async function get(unitUuid) {
    const [rows] = await connection.query("SELECT * FROM unit WHERE uuid=?", [
        unitUuid
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").Unit} unitData
 * @returns {Promise<void>}
 */
async function create(unitData) {
    const { uuid = createUuid(), name, type, symbol, created_by } = unitData;
    await connection.query(
        "INSERT INTO unit (uuid, name, type, symbol, created_by) VALUES (?, ?, ?, ?, ?)",
        [uuid, name, type, symbol, created_by]
    );
}

/**
 *
 * @param {import("@hubsome/types").Unit} unitData
 * @returns {Promise<void>}
 */
async function update(unitData) {
    const { uuid, name, type, symbol, updated_by } = unitData;
    await connection.query(
        "UPDATE unit SET name=?, type=?, symbol=?, updated_by=? WHERE uuid=?",
        [name, type, symbol, updated_by, uuid]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} uuid
 * @returns {Promise<void>}
 */
async function remove(uuid) {
    await connection.query("DELETE FROM unit WHERE uuid=?", [uuid]);
}

export { get, create, update, remove };
