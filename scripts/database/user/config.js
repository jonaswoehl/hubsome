import { compareRecursive } from "../../shared/object.js";
import connection from "../setup/connection.js";

class Init {
    constructor() {
        this.theme = "light";
        this.layout = {
            aside: {
                open: true
            },
            navigation: {
                open: true
            },
            file: {
                browser: {
                    layout: "list"
                }
            }
        };
    }
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} userUuid 
 * @returns {Promise<import("@hubsome/types").User>}
 */
function get(userUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT config FROM user WHERE uuid=?",
            values: [userUuid]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                let config = results[0].config;
                if (config === null || config == "") {
                    config = await reset(userUuid);
                } else {
                    config = JSON.parse(results[0].config)
                };
                resolve(config);
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} userUuid 
 * @param {Init} config 
 * @returns {Promise<void>}
 */
function update(userUuid, config) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "UPDATE user SET config=? WHERE uuid=?",
            values: [JSON.stringify(config), userUuid]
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
 * @param {import("@hubsome/types").ResourceUUID} userUuid 
 * @returns {Promise<Init>}
 */
function reset(userUuid) {
    return new Promise(function(resolve, reject) {
        const init = new Init();
        connection.query({
            sql: "UPDATE user SET config=? WHERE uuid=?",
            values: [JSON.stringify(init), userUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(init)
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} userUuid 
 * @param {object} config 
 * @returns {Promise<Init | undefined>}
 */
async function resetIfInvalid(userUuid, config) {
    const isValid = compareRecursive(new Init(), config);
    if (isValid) {
        return
    }
    const configReset = await reset(userUuid);
    return configReset
}

export { 
    Init, 
    get, 
    update,
    reset,
    resetIfInvalid
}