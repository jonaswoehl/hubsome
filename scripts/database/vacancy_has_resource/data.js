import connection from "../setup/connection.js";


function get(vacancyUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM vacancy_has_resource WHERE vacancy_uuid=?",
            values: [vacancyUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
                return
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