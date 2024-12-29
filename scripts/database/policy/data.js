import connection from "../setup/connection.js";
import { create as createUuid } from "../../shared/uuid.js";

/**
 * 
 * @param {import("@hubsome/types").Policy} policyData 
 * @returns {Promise<void>}
 */
function create(policyData) {
    return new Promise(function (resolve, reject) {
        const {
            uuid = createUuid(),
            code,
            name,
            active = false,
            created_by
        } = policyData;
        for (const key of ["name", "created_by"]) {
            if (policyData[key] === undefined) {
                throw `missing ${key}`
            }
        }
        connection.query({
            sql: "INSERT INTO policy (uuid, code, name, active, created_by) VALUES (?, ?, ?, ?, ?)",
            values: [uuid, code, name, active, created_by]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} policyUuid 
 * @returns {Promise<import("@hubsome/types").Policy | null>}
 */
function get(policyUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM policy WHERE uuid=?",
            values: [policyUuid]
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

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} policyUuid 
 * @returns {Promise<void>}
 */
function remove(policyUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM policy WHERE uuid=?",
            values: [policyUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").Policy} policyData 
 * @returns {Promise<void>}
 */
function update(policyData) {
    return new Promise(function (resolve, reject) {
        const {
            uuid,
            code,
            name,
            active = false,
            updated_by
        } = policyData;
        for (const key of ["uuid", "code", "name", "updated_by"]) {
            if (policyData[key] === undefined) {
                throw `missing ${key}`
            }
        }
        connection.query({
            sql: "UPDATE policy SET code=?, name=?, active=?, updated_by=? WHERE uuid=?",
            values: [code, name, active, updated_by, uuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}


export {
    create,
    get,
    remove,
    update
}