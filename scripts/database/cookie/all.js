import connection from "../setup/connection.js";

function get() {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM cookie"
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results)
                } else {
                    resolve(null)
                }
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
                if (results.length > 0) {
                    resolve(results)
                } else {
                    resolve(null)
                }
            }
        })
    })
}

export {get, getByType}