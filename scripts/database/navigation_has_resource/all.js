import connection from "../setup/connection.js";

function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM navigation_has_resource"
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

export { get }