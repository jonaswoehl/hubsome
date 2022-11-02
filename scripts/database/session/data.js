// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import { sessionStore } from "../../session/setup/index.js";

function getBySessionId(sessionId) {
    return new Promise(function(resolve, reject) {
        connection.query({
        sql: "SELECT * FROM session WHERE session_id=?",
        values: [sessionId]
        }, function(error, results, fields) {
        if (error) {
            reject(error)
        } else {
            if (results.length > 0) {
                results[0].data = JSON.parse(results[0].data);
                resolve(results[0])
            } else {
                reject("no matching session_id found")
            }
        }
        })
    })
}

function updateCookieConsent(sessionId, consent) {
    return new Promise(async function(resolve, reject) {
        try {
            const sessionData = await getBySessionId(sessionId);
            sessionData.data.cookie_consent.submit = true;
            sessionData.data.cookie_consent.consent = consent;
            await updateData(sessionId, sessionData.data);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function updateData(sessionId, data) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE session SET data=? WHERE session_id=?",
            values: [JSON.stringify(data), sessionId]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {getBySessionId, updateCookieConsent}