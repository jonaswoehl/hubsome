import connection from "../setup/connection.js";

function get() {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM cookie"
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

function getByType(type) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM cookie WHERE type=?",
            values: [type]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

export {get, getByType}