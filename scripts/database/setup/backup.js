import connection from "./connection.js";

/**
 * 
 * @returns {Promise<string[]>}
 */
function getTableAll() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SHOW TABLES"
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                const tables = [];
                for (const result of results) {
                    tables.push(Object.values(result).at(0))
                }
                resolve(tables)
            }
        })
    })
}

export { getTableAll };