import connection from "../setup/connection.js";

function get(messageUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM message WHERE uuid=?",
            values: [messageUuid]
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

function create(resourceUuid, resource, html, messageUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "INSERT INTO message (uuid, resource_uuid, resource, html) VALUES (?, ?, ?, ?)",
            values: [messageUuid, resourceUuid, resource, html]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function markSent(messageUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE message SET sent=? WHERE uuid=?",
            values: [true, messageUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function markSeen(messageUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE message SET seen=? AND seen_at=NOW() WHERE uuid=?",
            values: [true, messageUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function markUnseenSeen(messageUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE message SET seen=? AND seen_at=NOW() WHERE uuid=? AND seen=?",
            values: [true, messageUuid, false]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })    
}

function updateHtml(messageUuid, html) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE message SET html=? WHERE uuid=?",
            values: [html, messageUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {get, create, markSeen, markUnseenSeen, markSent, updateHtml}