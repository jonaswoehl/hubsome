import connection from "../setup/connection.js";

function get(resourceCode) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM ??",
            values: [resourceCode]
        }, async function (error, results, fields) {
            if (error) {
                reject(error);
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

function clear(resourceCode) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "TRUNCATE ??",
            values: [resourceCode]
        }, async function (error, results, fields) {
            if (error) {
                reject(error);
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

export {
    get,
    clear
}