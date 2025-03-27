import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 *
 * @param {import("@hubsome/types").Guest} guestData
 * @returns {Promise<void>}
 */
async function create(guestData) {
    const {
        uuid = shared.uuid.create(),
        gender_uuid = null,
        first_name = null,
        last_name = null,
        email = null,
        config = null,
        session_id
    } = guestData;
    if (!session_id || typeof session_id !== "string") {
        throw "no or invalid session id provided";
    }
    await connection.query(
        "INSERT INTO guest (uuid, gender_uuid, first_name, last_name, email, config, session_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            gender_uuid,
            first_name,
            last_name,
            email,
            JSON.stringify(config),
            session_id
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} guestUuid
 * @returns {Promise<import("@hubsome/types").Guest | null>}
 */
async function get(guestUuid) {
    const [rows] = await connection.query("SELECT * FROM guest WHERE uuid=?", [
        guestUuid
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").SessionId} sessionId
 * @returns {Promise<import("@hubsome/types").Guest | null>}
 */
async function getBySessionId(sessionId) {
    const [rows] = await connection.query(
        "SELECT * FROM guest WHERE session_id=?",
        [sessionId]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} guestUuid
 * @returns {Promise<void>}
 */
async function clear(guestUuid) {
    await connection.query("DELETE FROM guest WHERE uuid=?", [guestUuid]);
}

/**
 *
 * @param {import("@hubsome/types").SessionId} sessionId
 * @returns {Promise<void>}
 */
async function clearBySessionId(sessionId) {
    await connection.query("DELETE FROM guest WHERE session_id=?", [sessionId]);
}

export { create, get, getBySessionId, clear, clearBySessionId };
