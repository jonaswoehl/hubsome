import connection from "../setup/connection.js";
import { create as createUuid } from "../../shared/uuid.js";
import { encrypt } from "../../shared/password.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} globalUuid
 * @returns {Promise<import("@hubsome/types").Global>}
 */
async function get(globalUuid) {
    const [rows] = await connection.query("SELECT * FROM global WHERE uuid=?", [
        globalUuid
    ]);
    return rows.length > 0 ? rows.at(0) : rows;
}

/**
 *
 * @param {import("@hubsome/types").Global} globalData
 * @returns {Promise<void>}
 */
async function update(globalData) {
    const {
        uuid,
        code,
        value = null,
        name = null,
        description = null,
        localize = false,
        encrypt: encryptValue = false,
        updated_by
    } = globalData;
    await connection.query(
        "UPDATE global SET code=?, value=?, name=?, description=?, localize=?, encrypt=?, updated_by=? WHERE uuid=?",
        [code, encryptValue ? encrypt(value) : value, name, description, localize, encryptValue, updated_by, uuid]
    );
}

/**
 *
 * @param {import("@hubsome/types").Global} globalData
 * @returns {Promise<void>}
 */
async function create(globalData) {
    const {
        uuid = createUuid(),
        code,
        value = null,
        name = null,
        description = null,
        localize = false,
        encrypt: encryptValue = false,
        created_by
    } = globalData;
    await connection.query(
        "INSERT INTO global (uuid, code, value, name, description, localize, encrypt, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [uuid, code, encryptValue ? encrypt(value) : value, name, description, localize, encryptValue, created_by]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} globalUuid
 * @returns {Promise<void>}
 */
async function remove(globalUuid) {
    await connection.query("DELETE FROM global WHERE uuid=?", [globalUuid]);
}

export { create, get, update, remove };
