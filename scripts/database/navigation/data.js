import connection from "../setup/connection.js";
import * as page from "../page/index.js";
import * as post from "../post/index.js";
import * as navigationShared from "./shared.js";
const database = {
    navigation: {
        shared: navigationShared
    },
    page: page,
    post: post
}
import * as shared from "../../shared/index.js";

function create(navigationData) {
    return new Promise(function (resolve, reject) {
        const {
            uuid = shared.uuid.create(),
            type,
            code,
            name,
            created_by
        } = navigationData;
        connection.query({
            sql: "INSERT INTO navigation (uuid, type, code, name, created_by) VALUES (?, ?, ?, ?, ?)",
            values: [uuid, type, code, name, created_by]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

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

function update(navigationData) {
    return new Promise(async function (resolve, reject) {
        const {
            uuid,
            type,
            code,
            name,
            updated_by
        } = navigationData;
        connection.query({
            sql: "UPDATE navigation SET type=?, code=?, name=?, updated_by=? WHERE uuid=?",
            values: [type, code, name, updated_by, uuid]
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