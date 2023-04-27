import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

function create(genderUuid, firstName, lastName, email, config, sessionId, guestUuid) {
    return new Promise(function(resolve, reject) {
        if (guestUuid === undefined) {
            guestUuid = shared.uuid.create();
        }
        connection.query({
            sql: "INSERT INTO guest (uuid, gender_uuid, first_name, last_name, email, config, session_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
            values: [guestUuid, genderUuid, firstName, lastName, email, JSON.stringify(config), sessionId]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function get(guestUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM guest WHERE uuid=?",
            values: [guestUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results)
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function getBySessionId(sessionId) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM guest WHERE session_id=?",
            values: [sessionId]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results[0])
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function clear(guestUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM guest WHERE uuid=?",
            values: [guestUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function clearBySessionId(sessionId) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM guest WHERE session_id=?",
            values: [sessionId]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {create, get, getBySessionId, clear, clearBySessionId}