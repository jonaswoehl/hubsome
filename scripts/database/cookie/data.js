import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

function get(cookieUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM cookie WHERE uuid=?",
            values: [cookieUuid]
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

function create(uuid, type, code, name, description, businessUuid, userUuid) {
    return new Promise(function(resolve, reject) {
        if (uuid === null) {
            uuid = shared.uuid.create()
        }
        connection.query({
            sql: "INSERT INTO cookie (uuid, type, code, name, description, business_uuid, created_by) VALUES(?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, type, code, name, description, businessUuid, userUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function update(uuid, type, code, name, description, businessUuid, userUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE cookie SET type=?, code=?, name=?, description=?, business_uuid=?, updated_by=? WHERE uuid=?",
            values: [type, code, name, description, businessUuid, userUuid, uuid]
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