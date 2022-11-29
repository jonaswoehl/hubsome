import connection from "../setup/connection.js";

function create(sectionUuid, title, subdivided, userUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "INSERT INTO section (uuid, title, subdivided, created_by) VALUES (?, ?, ?, ?)",
            values: [sectionUuid, title, subdivided, userUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function get(sectionUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM section WHERE uuid=?",
            values: [sectionUuid]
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

function update(sectionUuid, title, subdivided, userUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE section SET title=?, subdivided=?, updated_by=? WHERE uuid=?",
            values: [title, subdivided, userUuid, sectionUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function remove(sectionUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM section WHERE uuid=?",
            values: [sectionUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {get, update, create, remove}