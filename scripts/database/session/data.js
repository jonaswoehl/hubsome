import connection from "../setup/connection.js";

/**
 *
 * @param {import("@hubsome/types").SessionId} sessionId
 * @returns {Promise<import("@hubsome/types").Session | null>}
 */
async function getBySessionId(sessionId) {
    const [rows] = await connection.query(
        "SELECT * FROM session WHERE session_id=?",
        [sessionId]
    );
    if (rows.length === 0) {
        return null;
    }
    rows.at(0).data = JSON.parse(rows.at(0).data);
    return rows.at(0);
}

/**
 *
 * @param {import("@hubsome/types").SessionId} sessionId
 * @param {import("@hubsome/types").ResourceUUID[]} consent
 * @returns {Promise<void>}
 */
async function updateCookieConsent(sessionId, consent) {
    try {
        if (consent !== null && !Array.isArray(consent)) {
            throw `consent must be null or array, is ${typeof consent}`;
        }
        const sessionData = await getBySessionId(sessionId);
        if (!sessionData) {
            throw "no session data found";
        }
        sessionData.data.cookie_consent.submit = true;
        sessionData.data.cookie_consent.consent = consent;
        await updateData(sessionId, sessionData.data);
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {import("@hubsome/types").SessionId} sessionId
 * @param {object} data
 * @returns {Promise<void>}
 */
async function updateData(sessionId, data) {
    await connection.query("UPDATE session SET data=? WHERE session_id=?", [
        JSON.stringify(data),
        sessionId
    ]);
}

/**
 *
 * @param {import("@hubsome/types").SessionId} sessionId
 * @returns {Promise<void>}
 */
async function remove(sessionId) {
    await connection.query("DELETE FROM session WHERE session_id=?", [
        sessionId
    ]);
}

export { getBySessionId, updateCookieConsent, updateData, remove };
