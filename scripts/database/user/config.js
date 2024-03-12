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

async function resetIfInvalid(userUuid, config) {
    const isValid = compareRecursive(new Init(), config);
    if (isValid) {
        return null
    }
    console.log(`resetting config for user ${userUuid}`)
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