import connection from "../setup/connection.js";

/**
 * 
 * @param {import("@hubsome/types").ResourceIdentifier} resourceCode 
 * @returns {Promise<import("@hubsome/types").Page[] | null>}
 */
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

/**
 * 
 * @returns {Promise<import("@hubsome/types").Page[] | null>}
 */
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