import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 * 
 * @param {import("@hubsome/types").Navigation} navigationData 
 * @returns {Promise<void>}
 */
function create(navigationData) {
    return new Promise(function (resolve, reject) {
        const {
            uuid = shared.uuid.create(),
            type,
            code,
            name,
            title = null,
            created_by
        } = navigationData;
        connection.query({
            sql: "INSERT INTO navigation (uuid, type, code, name, title, created_by) VALUES (?, ?, ?, ?, ?, ?)",
            values: [uuid, type, code, name, title, created_by]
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
 * @param {import("@hubsome/types").ResourceUUID} navigationUuid 
 * @returns {Promise<import("@hubsome/types").Navigation | null>}
 */
function get(navigationUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM navigation WHERE uuid=?",
            values: [navigationUuid]
        }, async function (error, results, fields) {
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
 * @param {string} code 
 * @returns {Promise<import("@hubsome/types").Navigation | null>}
 */
function getByCode(code) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM navigation WHERE code=?",
            values: [code]
        }, async function (error, results, fields) {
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
 * @param {import("@hubsome/types").ResourceUUID} navigationUuid 
 * @returns {Promise<void>}
 */
function remove(navigationUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM navigation WHERE uuid=?",
            values: [navigationUuid]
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
 * @param {import("@hubsome/types").Navigation} navigationData 
 * @returns {Promise<void>}
 */
function update(navigationData) {
    return new Promise(async function (resolve, reject) {
        const {
            uuid,
            type,
            code,
            name,
            title = null,
            updated_by
        } = navigationData;
        connection.query({
            sql: "UPDATE navigation SET type=?, code=?, name=?, title=?, updated_by=? WHERE uuid=?",
            values: [type, code, name, title, updated_by, uuid]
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
    getByCode, 
    remove, 
    update 
}