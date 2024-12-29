import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 * 
 * @param {import("@hubsome/types").Role} roleData 
 * @returns {Promise<void>}
 */
function create(roleData) {
    return new Promise(function (resolve, reject) {
        const {
            uuid = shared.uuid.create(),
            code,
            name,
            created_by
        } = roleData;
        for (const key in roleData) {
            if (roleData[key] === undefined) {
                throw `missing ${key}`
            }
        }
        connection.query({
            sql: "INSERT INTO role (uuid, code, name, created_by) VALUES (?, ?, ?, ?)",
            values: [uuid, code, name, created_by]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve();
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} roleUuid 
 * @returns {Promise<import("@hubsome/types").Role>}
 */
function get(roleUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM role WHERE uuid=?",
            values: [roleUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results[0])
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} roleUuid 
 * @returns {Promise<import("@hubsome/types").User[] | null>}
 */
function getUser(roleUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM user WHERE role_uuid=?",
            values: [roleUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} roleUuid 
 * @returns {Promise<number>}
 */
function getUserCount(roleUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT COUNT(*) FROM user WHERE role_uuid=?",
            values: [roleUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results[0]["COUNT(*)"])
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").Role} roleData 
 * @returns {Promise<void>}
 */
function update(roleData) {
    return new Promise(function (resolve, reject) {
        const {
            uuid,
            code,
            name,
            updated_by
        } = roleData;
        for (const key in roleData) {
            if (roleData[key] === undefined) {
                throw `missing ${key}`
            }
        }
        connection.query({
            sql: "UPDATE role SET code=?, name=?, updated_by=? WHERE uuid=?",
            values: [code, name, updated_by, uuid]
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
 * @param {import("@hubsome/types").ResourceUUID} uuid 
 * @returns {Promise<void>}
 */
function remove (uuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM role WHERE uuid=?",
            values: [uuid]
        }, function (error) {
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
    getUser, 
    getUserCount, 
    update,
    remove
};