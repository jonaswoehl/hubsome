import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 *
 * @param {string} code
 * @param {string} name
 * @param {string} version
 * @param {object} config
 * @param {*} data
 * @param {boolean} active
 * @returns {Promise<void>}
 */
async function create(code, name, version, config, data, active) {
    const uuid = shared.uuid.create();
    await connection.query(
        "INSERT INTO extension (uuid, code, name, version, config, data, active) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [uuid, code, name, version, JSON.stringify(config), data, active]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} extensionUuid
 * @returns {Promise<import("@hubsome/types").Extension>}
 */
async function get(extensionUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM extension WHERE uuid=?",
        [extensionUuid]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {string} code
 * @returns {Promise<import("@hubsome/types").Extension>}
 */
async function getByCode(code) {
    const [rows] = await connection.query(
        "SELECT * FROM extension WHERE code=?",
        [code]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} extensionUuid
 * @param {*} data
 * @returns {Promise<void>}
 */
async function updateData(extensionUuid, data) {
    await connection.query("UPDATE extension SET data=? WHERE uuid=?", [
        JSON.stringify(data),
        extensionUuid
    ]);
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} extensionUuid
 * @returns {Promise<object>}
 */
async function getConfig(extensionUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM extension WHERE uuid=?",
        [extensionUuid]
    );
    return rows.length > 0 && rows.at(0).config
        ? JSON.parse(rows.at(0).config)
        : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} extensionUuid
 * @param {object} config
 * @returns {Promise<void>}
 */
async function updateConfig(extensionUuid, config) {
    await connection.query("UPDATE extension SET config=? WHERE uuid=?", [
        JSON.stringify(config),
        extensionUuid
    ]);
}

export { create, get, getByCode, getConfig, updateData, updateConfig };
