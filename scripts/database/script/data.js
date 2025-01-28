import connection from "../setup/connection.js";

import { create as createUuid } from "../../shared/uuid.js";
const shared = {
    uuid: {
        create: createUuid
    }
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} scriptUuid 
 * @returns {Promise<import("@hubsome/types").Script | null>}
 */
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

/**
 * 
 * @param {import("@hubsome/types").Script} scriptData 
 * @returns {Promise<void>}
 */
function create(scriptData) {
    return new Promise(function(resolve, reject) {
        const {
            uuid = shared.uuid.create(),
            name,
            code,
            description = null,
            source = null,
            defer = false,
            async = false,
            js = null,
            active = false,
            created_by
        } = scriptData;
        connection.query({
            sql: "INSERT INTO script (uuid, name, code, description, source, defer, async, js, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, name, code, description, source, defer, async, js, active, created_by]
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
 * @param {import("@hubsome/types").Script} scriptData 
 * @returns {Promise<void>}
 */
function update(scriptData) {
    return new Promise(function(resolve, reject) {
        const {
            uuid,
            name,
            code,
            description = null,
            source = null,
            defer = false,
            async = false,
            js = null,
            active = false,
            updated_by
        } = scriptData;
        connection.query({
            sql: "UPDATE script SET name=?, code=?, description=?, source=?, defer=?, async=?, js=?, active=?, updated_by=? WHERE uuid=?",
            values: [name, code, description, source, defer, async, js, active, updated_by, uuid]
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
 * @param {import("@hubsome/types").ResourceUUID} scriptUuid 
 * @returns {Promise<void>}
 */
function remove (scriptUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM script WHERE uuid=?",
            values: [scriptUuid]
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