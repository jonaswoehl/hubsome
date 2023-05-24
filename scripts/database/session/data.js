// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";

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

async function updateCookieConsent(sessionId, consent) {
    try {
        const sessionData = await getBySessionId(sessionId);
        if (sessionData === null) {
            throw "no session data found"
        }
        sessionData.data.cookie_consent.submit = true;
        sessionData.data.cookie_consent.consent = consent;
        await updateData(sessionId, sessionData.data);
    } catch (error) {
        throw error
    }
}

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

export { getBySessionId, updateCookieConsent, updateData }