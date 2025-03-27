import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 *
 * @param {import("@hubsome/types").Role} roleData
 * @returns {Promise<void>}
 */
async function create(roleData) {
    const { uuid = shared.uuid.create(), code, name, created_by } = roleData;
    for (const key in roleData) {
        if (roleData[key] === undefined) {
            throw `missing ${key}`;
        }
    }
    await connection.query(
        "INSERT INTO role (uuid, code, name, created_by) VALUES (?, ?, ?, ?)",
        [uuid, code, name, created_by]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} roleUuid
 * @returns {Promise<import("@hubsome/types").Role>}
 */
async function get(roleUuid) {
    const [rows] = await connection.query("SELECT * FROM role WHERE uuid=?", [
        roleUuid
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} roleUuid
 * @returns {Promise<import("@hubsome/types").User[] | null>}
 */
async function getUser(roleUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM user WHERE role_uuid=?",
        [roleUuid]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} roleUuid
 * @returns {Promise<number>}
 */
async function getUserCount(roleUuid) {
    const [rows] = await connection.query(
        "SELECT COUNT(*) FROM user WHERE role_uuid=?",
        [roleUuid]
    );
    return rows.length > 0 ? rows.at(0)["COUNT(*)"] : null;
}

/**
 *
 * @param {import("@hubsome/types").Role} roleData
 * @returns {Promise<void>}
 */
async function update(roleData) {
    const { uuid, code, name, updated_by } = roleData;
    for (const key in roleData) {
        if (roleData[key] === undefined) {
            throw `missing ${key}`;
        }
    }
    await connection.query(
        "UPDATE role SET code=?, name=?, updated_by=? WHERE uuid=?",
        [code, name, updated_by, uuid]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} uuid
 * @returns {Promise<void>}
 */
async function remove(uuid) {
    await connection.query("DELETE FROM role WHERE uuid=?", [uuid]);
}

export { create, get, getUser, getUserCount, update, remove };
