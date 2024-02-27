import connection from "../setup/connection.js";

function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM tag"
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

function getExternal() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM tag WHERE internal=?",
            values: [false]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

function getInternal() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM tag WHERE internal=?",
            values: [true]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

export { get, getExternal, getInternal };