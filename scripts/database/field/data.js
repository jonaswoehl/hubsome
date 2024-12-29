import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import { getResourceValid } from "./shared.js";

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} fieldUuid 
 * @returns {Promise<import("@hubsome/types").Field | null>}
 */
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

/**
 * 
 * @param {string} fieldCode 
 * @returns {Promise<import("@hubsome/types").Field>}
 */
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

/**
 * 
 * @param {import("@hubsome/types").Field} fieldData 
 * @returns {Promise<void>}
 */
function create(fieldData) {
    return new Promise(function(resolve, reject) {
        const {
            uuid = shared.uuid.create(),
            resource,
            type,
            source_resource = null,
            source_option = null,
            code,
            name,
            description = null,
            prefix = null,
            suffix = null,
            localize = false,
            created_by
        } = fieldData;
        const resourceValid = getResourceValid();
        if (!resourceValid.includes(resource)) {
            throw `invalid resource ${resource}`
        }
        connection.query({
            sql: "INSERT INTO field (uuid, resource, type, source_resource, source_option, code, name, description, prefix, suffix, localize, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, resource, type, source_resource, source_option, code, name, description, prefix, suffix, localize, created_by]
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
 * @param {import("@hubsome/types").Field} fieldData 
 * @param {boolean} skipResourceValidation 
 * @returns {Promise<void>}
 */
function update(fieldData, skipResourceValidation) {
    return new Promise(function(resolve, reject) {
        const {
            uuid,
            resource,
            type,
            source_resource = null,
            source_option = null,
            code,
            name,
            description = null,
            prefix = null,
            suffix = null,
            localize = false,
            updated_by
        } = fieldData;
        if (!skipResourceValidation) {
            const resourceValid = getResourceValid();
            if (!resourceValid.includes(resource)) {
                throw `invalid resource ${resource}`
            }
        }
        for (const key in fieldData) {
            if (fieldData[key] === undefined) {
                throw `missing ${key}`
            }
        }
        connection.query({
            sql: "UPDATE field SET resource=?, type=?, source_resource=?, source_option=?, code=?, name=?, description=?, prefix=?, suffix=?, localize=?, updated_by=? WHERE uuid=?",
            values: [resource, type, source_resource, source_option ? JSON.stringify(source_option) : null, code, name, description, prefix, suffix, localize, updated_by, uuid]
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
 * @param {import("@hubsome/types").ResourceUUID} fieldUuid 
 * @returns {Promise<void>}
 */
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