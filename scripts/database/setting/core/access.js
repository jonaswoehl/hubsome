import connection from "../../setup/connection.js";
import { decrypt, encrypt } from "../../../shared/password.js";

/** @type {import("@hubsome/types").SettingCoreAccess} */
class Init {
    constructor() {
        this.frontend = {
            advisor: {
                active: true,
                filter: null
            },
            member: {
                active: true,
                filter: null
            }
        },
        this.backend = {
            user: {
                active: true,
                filter: null
            }
        },
        this.private = {
            active: false,
            password: null
        }
    }
}

/**
 * 
 * @returns {Promise<import("@hubsome/types").SettingCoreAccess>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM setting WHERE kind=? AND type=?",
            values: ["core", "access"]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                try {
                    const data = JSON.parse(results[0].data)
                    if (data.private.password && Array.isArray(data.private.password)) {
                        const decrypted = [];
                        for (const item of data.private.password) {
                            decrypted.push(decrypt(item))
                        }
                        data.private.password = decrypted;
                    }
                    resolve(data)
                } catch (error) {
                    reject(error)
                }
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").SettingCoreAccess} data 
 * @param {import("@hubsome/types").ResourceUUID} userUuid 
 * @returns {Promise<void>}
 */
function update(data, userUuid) {
    return new Promise(async function (resolve, reject) {
        try {
            if (data.private.password && Array.isArray(data.private.password)) {
                const encrypted = [];
                for (const item of data.private.password) {
                    encrypted.push(encrypt(item))
                }
                data.private.password = encrypted;
            }
            connection.query({
                sql: "UPDATE setting SET data=?, updated_by=? WHERE kind=? AND type=?",
                values: [JSON.stringify(data), userUuid, "core", "access"]
            }, function (error, results, fields) {
                if (error) {
                    throw error
                } else {
                    resolve()
                }
            })
        } catch (error) {
            reject(error)
        }
    })
}

export { 
    Init, 
    get, 
    update 
}