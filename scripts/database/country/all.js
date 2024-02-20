import connection from "../setup/connection.js";


function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM country"
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results);
            }
        })
    })
}

function getIsoCode() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT iso_code FROM country"
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results)
            }
        })
    })
}

export { get, getIsoCode };