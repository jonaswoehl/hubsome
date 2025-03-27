import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {string} token
 * @returns {Promise<void>}
 */
async function destroy(resource, token) {
    await connection.query("DELETE FROM token WHERE resource=? AND token=?", [
        resource,
        token
    ]);
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} tokenUuid
 * @returns {Promise<import("@hubsome/types").Token | null>}
 */
async function get(tokenUuid) {
    const [rows] = await connection.query("SELECT * FROM token WHERE uuid=?", [
        tokenUuid
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {string} token
 * @returns {Promise<import("@hubsome/types").Token | null>}
 */
async function getByToken(token) {
    const [rows] = await connection.query("SELECT * FROM token WHERE token=?", [
        token
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").Token} tokenData
 * @param {Date} [expiresAt]
 * @returns {Promise<void>}
 */
async function register(tokenData, expiresAt) {
    const {
        uuid = shared.uuid.create(),
        resource,
        resource_uuid,
        type,
        token,
        config = null
    } = tokenData;
    await connection.query(
        "INSERT INTO token (uuid, resource, resource_uuid, type, token, config, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            resource,
            resource_uuid,
            type,
            token,
            config ? JSON.stringify(config) : null,
            expiresAt ?? null
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} tokenUuid
 * @returns {Promise<void>}
 */
async function remove(tokenUuid) {
    await connection.query("DELETE FROM token WHERE uuid=?", [tokenUuid]);
}

/**
 *
 * @param {string} token
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @returns {Promise<void>}
 */
async function verify(token, resource) {
    const [rows] = await connection.query(
        `SELECT EXISTS(SELECT * FROM token WHERE token=?${resource ? " AND resource=?" : ""})`,
        [token, resource]
    );
    if (rows.length === 0 || !rows.at(0)[Object.keys(rows.at(0)).at(0)]) {
        throw `token not found for resource`;
    }
}

export { destroy, get, getByToken, register, remove, verify };
