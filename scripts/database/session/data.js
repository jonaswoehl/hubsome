import connection from "../setup/connection.js";

/**
 * 
 * @param {import("@hubsome/types").SessionId} sessionId 
 * @returns {Promise<import("@hubsome/types").Session | null>}
 */
function getBySessionId(sessionId) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM session WHERE session_id=?",
            values: [sessionId]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            }
            if (results.length === 0) {
                resolve(null)
            }
            if (results.length > 0) {
                results[0].data = JSON.parse(results[0].data);
                resolve(results[0])
            }
        })
    })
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
            throw `consent must be null or array, is ${typeof consent}`
        }
        const sessionData = await getBySessionId(sessionId);
        if (!sessionData) {
            throw "no session data found"
        }
        sessionData.data.cookie_consent.submit = true;
        sessionData.data.cookie_consent.consent = consent;
        await updateData(sessionId, sessionData.data);
    } catch (error) {
        throw error
    }
}

/**
 * 
 * @param {import("@hubsome/types").SessionId} sessionId 
 * @param {object} data
 * @returns {Promise<void>}
 */
function updateData(sessionId, data) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "UPDATE session SET data=? WHERE session_id=?",
            values: [JSON.stringify(data), sessionId]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").SessionId} sessionId 
 * @returns {Promise<void>}
 */
function remove(sessionId) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM session WHERE session_id=?",
            values: [sessionId]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results)
            }
        })
    })
}

export { 
    getBySessionId, 
    updateCookieConsent, 
    updateData,
    remove
}