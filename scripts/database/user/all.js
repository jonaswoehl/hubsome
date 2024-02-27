import connection from "../setup/connection.js";

function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM user",
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

function getByRole(roleUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM user WHERE role_uuid=?",
            values: [roleUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

export { get, getByRole };
