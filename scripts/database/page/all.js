import connection from "../setup/connection.js";

function get(resourceCode) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM ??",
            values: [resourceCode ?? "page"]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

function getPublic() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM page WHERE published=? AND restricted=?",
            values: [true, false]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

export { get, getPublic };