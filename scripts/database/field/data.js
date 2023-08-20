import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import * as fieldShared from "./shared.js";
const field = {
    shared: fieldShared
}

function get(fieldUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM field WHERE uuid=?",
            values: [fieldUuid]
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

function getByCode(fieldCode) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM field WHERE code=?",
            values: [fieldCode]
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

function create(fieldUuid, resource, type, code, name, description, prefix, suffix, localize, userUuid) {
    return new Promise(function(resolve, reject) {
        if (fieldUuid === null) {
            fieldUuid = shared.uuid.create();
        }
        connection.query({
            sql: "INSERT INTO field (uuid, resource, type, code, name, description, prefix, suffix, localize, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            values: [fieldUuid, resource, type, code, name, description, prefix, suffix, localize, userUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function update(fieldUuid, resource, type, code, name, description, prefix, suffix, localize, userUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE field SET resource=?, type=?, code=?, name=?, description=?, prefix=?, suffix=?, localize=?, updated_by=? WHERE uuid=?",
            values: [resource, type, code, name, description, prefix, suffix, localize, userUuid, fieldUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function remove(fieldUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM field WHERE uuid=?",
            values: [fieldUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {
    get, 
    getByCode,
    create, 
    update, 
    remove
}