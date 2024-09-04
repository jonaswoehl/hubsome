import connection from "../setup/connection.js";

function get(unitUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM unit WHERE uuid=?",
            values: [unitUuid]
        }, function(error, results, fields) {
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

export {get};