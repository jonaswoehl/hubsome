import connection from "../setup/connection.js";
import { create as createUuid } from "../../shared/uuid.js";

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} globalUuid 
 * @returns {Promise<import("@hubsome/types").Global>}
 */
function get(globalUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM global WHERE uuid=?",
            values: [globalUuid]
        }, function(error, results, fields) {
            if (error) {
                return reject()
            }
            if (results.length > 0) {
                resolve(results[0])
            } else {
                resolve(null)
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").Global} globalData 
 * @returns {Promise<void>}
 */
function update(globalData) {
    return new Promise(function(resolve, reject) {
        const {
            uuid,
            code,
            value = null,
            name = null,
            description = null,
            localize = false,
            updated_by
        } = globalData;
        connection.query({
            sql: "UPDATE global SET code=?, value=?, name=?, description=?, localize=?, updated_by=? WHERE uuid=?",
            values: [code, value, name, description, localize, updated_by, uuid]
        }, function (error) { 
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
 * @param {import("@hubsome/types").Global} globalData 
 * @returns {Promise<void>}
 */
function create(globalData) {
    return new Promise(function(resolve, reject) {
        const {
            uuid = createUuid(),
            code,
            value = null,
            name = null,
            description = null,
            localize = false,
            created_by
        } = globalData;
        connection.query({
            sql: "INSERT INTO global (uuid, code, value, name, description, localize, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, code, value, name, description, localize, created_by]
        }, function (error) {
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
 * @param {import("@hubsome/types").ResourceUUID} globalUuid 
 * @returns {Promise<void>}
 */
function remove (globalUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM global WHERE uuid=?",
            values: [globalUuid]
        }, function(error) {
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
    update,
    remove
};