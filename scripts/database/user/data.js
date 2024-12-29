import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import { Init as ConfigInit } from "./config.js";

/**
 * 
 * @param {import("@hubsome/types").User} userData 
 * @returns {Promise<void>}
 */
function create(userData) {
    return new Promise(function (resolve, reject) {
        const {
            uuid = shared.uuid.create(),
            gender_uuid = null,
            first_name = null,
            last_name = null,
            email,
            business_uuid = null,
            role_uuid,
            active = false,
            config = new ConfigInit(),
            created_by
        } = userData;
        for (const key in userData) {
            if (userData[key] === undefined) {
                throw `missing ${key}`
            }
        }
        connection.query({
            sql: "INSERT INTO user (uuid, gender_uuid, first_name, last_name, email, business_uuid, role_uuid, active, config, created_by) VALUES ( ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, gender_uuid, first_name, last_name, email, business_uuid, role_uuid, active, JSON.stringify(config), created_by]
        }, function (error) {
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
 * @param {import("@hubsome/types").ResourceUUID} userUuid 
 * @returns {Promise<import("@hubsome/types").User | null>}
 */
function get(userUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM user WHERE uuid=?",
            values: [userUuid]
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
 * @param {string} userEmail 
 * @returns {Promise<import("@hubsome/types").User | null>}
 */
function getUuid(userEmail) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT uuid FROM user WHERE email=?",
            values: [userEmail]
        }, function (error, results, fields) {
            if (error) {
                reject(error);
            } else {
                if (results.length > 0) {
                    resolve(results[0].uuid)
                } else {
                    resolve(null)
                }
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} userUuid 
 * @returns {Promise<void>}
 */
function remove(userUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM user WHERE uuid=?",
            values: [userUuid]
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
 * @param {import("@hubsome/types").User} userData 
 * @returns {Promise<void>}
 */
function update(userData) {
    return new Promise(function (resolve, reject) {
        const {
            uuid,
            gender_uuid = null,
            first_name = null,
            last_name = null,
            email,
            business_uuid = null,
            role_uuid = null,
            email_update = false,
            active = false,
            updated_by
        } = userData;
        for (const key in userData) {
            if (userData[key] === undefined) {
                throw `missing ${key}`
            }
        }
        connection.query({
            sql: "UPDATE user SET gender_uuid=?, first_name=?, last_name=?, email=?, business_uuid=?, role_uuid=?, active=?, updated_by=? WHERE uuid=?",
            values: [gender_uuid, first_name, last_name, email, business_uuid, role_uuid, active, updated_by, uuid]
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
 * @param {string} userEmail 
 * @returns {Promise<boolean>}
 */
function verifyEmail(userEmail) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM user WHERE email=? LIMIT 1",
            values: [userEmail]
        }, function (error, results, fields) {
            if (error) {
                reject(error);
            } else {
                // check the result of the query and return if the email address was valid
                if (typeof results !== "undefined" && results.length > 0) {
                    // return true if the results array size is at least one (it can be just one since the email is a unique key)
                    resolve(true);
                } else {
                    // return false if no matching email adress was found
                    resolve(false);
                }
            }
        })
    })
}

export { create, get, getUuid, remove, update, verifyEmail }