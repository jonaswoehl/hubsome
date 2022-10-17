// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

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
                resolve(results[0])
            } else {
                reject("no matching session_id found")
            }
        }
        })
    })
}

function updateSocketId(sessionId, socketId) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE session SET socket_id=? WHERE session_id=?",
            values: [socketId, sessionId]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {getBySessionId, updateSocketId}