/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. connection
*/
import connection from "../setup/connection.js";
import * as event from "../event/index.js";
const database = {
    event: event
}

import * as shared from "../../shared/index.js";

function create(code, name, userUuid) {
    return new Promise(function (resolve, reject) {
        let uuid = shared.uuid.create();
        connection.query({
            sql: "INSERT INTO division (uuid, code, name, created_by) VALUES (?, ?, ?, ?)",
            values: [uuid, code, name, userUuid]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                await database.event.data.create("division", uuid, "create");
                resolve()
            }
        })
    })
}

function get(divisionUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM division WHERE uuid=?",
            values: [divisionUuid]
        }, function (error, results, fields) {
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

function getAdvisor(divisionUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM advisor WHERE division_uuid=?",
            values: [divisionUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results)
            }
        })
    })
}

function getAdvisorCount(divisionUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT COUNT(*) FROM advisor WHERE division_uuid=?",
            values: [divisionUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results[0]["COUNT(*)"])
            }
        })
    })
}

function getByCode(divisionCode) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM division WHERE code=?",
            values: [divisionCode]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results[0])
            }
        })
    })
}

function update(divisionUuid, code, name, userUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "UPDATE division SET code=?, name=?, updated_by=? WHERE uuid=?",
            values: [code, name, userUuid, divisionUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export { create, get, getAdvisor, getAdvisorCount, getByCode, update };