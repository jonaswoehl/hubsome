import connection from "../setup/connection.js";

function get() {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM api_has_resource"
        }, function(error, results, fields) {
            if (error) {
                return reject()
            }
            resolve(results.length > 0 ? results : null)
        })
    })
}


export {
    get
}