import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 *
 * @param {import("@hubsome/types").Navigation} navigationData
 * @returns {Promise<void>}
 */
async function create(navigationData) {
    const {
        uuid = shared.uuid.create(),
        type,
        code,
        name,
        title = null,
        created_by
    } = navigationData;
    await connection.query(
        "INSERT INTO navigation (uuid, type, code, name, title, created_by) VALUES (?, ?, ?, ?, ?, ?)",
        [uuid, type, code, name, title, created_by]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} navigationUuid
 * @returns {Promise<import("@hubsome/types").Navigation | null>}
 */
async function get(navigationUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM navigation WHERE uuid=?",
        [navigationUuid]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {string} code
 * @returns {Promise<import("@hubsome/types").Navigation | null>}
 */
async function getByCode(code) {
    const [rows] = await connection.query(
        "SELECT * FROM navigation WHERE code=?",
        [code]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} navigationUuid
 * @returns {Promise<void>}
 */
async function remove(navigationUuid) {
    await connection.query("DELETE FROM navigation WHERE uuid=?", [
        navigationUuid
    ]);
}

/**
 *
 * @param {import("@hubsome/types").Navigation} navigationData
 * @returns {Promise<void>}
 */
async function update(navigationData) {
    const { uuid, type, code, name, title = null, updated_by } = navigationData;
    await connection.query(
        "UPDATE navigation SET type=?, code=?, name=?, title=?, updated_by=? WHERE uuid=?",
        [type, code, name, title, updated_by, uuid]
    );
}

export { create, get, getByCode, remove, update };
