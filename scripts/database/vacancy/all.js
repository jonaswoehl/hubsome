import connection from "../setup/connection.js";

function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM vacancy"
        }, function (error, results, fields) {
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