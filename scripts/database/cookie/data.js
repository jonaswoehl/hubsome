import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

import { typeValid } from "./shared.js";

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} cookieUuid 
 * @returns {Promise<import("@hubsome/types").Cookie>}
 */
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

/**
 * 
 * @param {import("@hubsome/types").Cookie} cookieData 
 * @returns {Promise<void>}
 */
function create(cookieData) {
    return new Promise(function(resolve, reject) {
        const {
            uuid = shared.uuid.create(),
            code,
            type,
            name,
            description = null,
            business_uuid = null,
            necessary = false,
            active = false,
            created_by
        } = cookieData;
        if (!typeValid.some(function(item) {
            return item.id === type
        })) {
            throw `invalid type ${type}`
        }
        connection.query({
            sql: "INSERT INTO cookie (uuid, code, type, name, description, business_uuid, necessary, active, created_by) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, code, type, name, description, business_uuid, necessary, active, created_by]
        }, function(error, results, fields) {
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
 * @param {import("@hubsome/types").Cookie} cookieData 
 * @returns {Promise<void>}
 */
function update(cookieData) {
    return new Promise(function(resolve, reject) {
        const {
            uuid,
            code,
            type,
            name,
            description = null,
            business_uuid = null,
            necessary = false,
            active = false,
            updated_by
        } = cookieData;
        if (!typeValid.some(function(item) {
            return item.id === type
        })) {
            throw `invalid type ${type}`
        }
        connection.query({
            sql: "UPDATE cookie SET code=?, type=?, name=?, description=?, business_uuid=?, necessary=?, active=?, updated_by=? WHERE uuid=?",
            values: [code, type, name, description, business_uuid, necessary, active, updated_by, uuid]
        }, function(error, results, fields) {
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
 * @param {import("@hubsome/types").ResourceUUID} cookieUuid 
 * @returns {Promise<void>}
 */
function remove (cookieUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM cookie WHERE uuid=?",
            values: [cookieUuid]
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
    get, 
    create, 
    update,
    remove
}