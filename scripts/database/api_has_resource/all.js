import connection from "../setup/connection.js";

function get() {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM api_has_resource"
        }, function(error, results, fields) {
            if (error) {
                return reject()
            }
            if (results.length > 0) {
                resolve(results)
            } else {
                resolve(null)
            }
        })
    })
}


export {
    get
}