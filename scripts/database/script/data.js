import connection from "../setup/connection.js";

function get(scriptUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM script WHERE uuid=?",
            values: [scriptUuid]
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

function create(uuid, code, name, description, js, active, userUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "INSERT INTO script (uuid, code, name, description, js, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, code, name, description, js, active, userUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function update(scriptUuid, code, name, description, js, active, userUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE script SET code=?, name=?, description=?, js=?, active=?, updated_by=? WHERE uuid=?",
            values: [code, name, description, js, active, userUuid, scriptUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {get, create, update}