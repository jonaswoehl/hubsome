import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import * as extensionShared from "./shared.js";

const database = {
    extension: {
        shared: extensionShared
    }
}

function create(code, name, version, config, data, active) {
    return new Promise(function(resolve, reject) {
        const uuid = shared.uuid.create();
        connection.query({
            sql: "INSERT INTO extension (uuid, code, name, version, config, data, active) VALUES (?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, code, name, version, JSON.stringify(config), data, active]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function get(extensionUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM extension WHERE uuid=?",
            values: [extensionUuid]
        }, async function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    await database.extension.shared.extend(results[0]);
                    resolve(results[0])
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function getByCode(code) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM extension WHERE code=?",
            values: [code]
        }, async function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    await database.extension.shared.extend(results[0]);
                    resolve(results[0])
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function updateData(extensionUuid, data) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE extension SET data=? WHERE uuid=?",
            values: [JSON.stringify(data), extensionUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getConfig(extensionUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM extension WHERE uuid=?",
            values: [extensionUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length === 0 || !results[0].config) {
                    resolve(null)
                }
                resolve(JSON.parse(results[0].config))
            }
        })
    })
}

function updateConfig(extensionUuid, config) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE extension SET config=? WHERE uuid=?",
            values: [JSON.stringify(config), extensionUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export { create, get, getByCode, getConfig, updateData, updateConfig }