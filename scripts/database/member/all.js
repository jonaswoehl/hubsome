import connection from "../setup/connection.js";

function get(resourceCode) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM ??",
            values: [resourceCode ?? "member"]
        }, async function (error, results, fields) {
            if (error) {
                reject(error);
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

function getActive() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM member WHERE active=?",
            values: [true]
        }, async function (error, results, fields) {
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

function getByBusiness(businessUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM member WHERE business_uuid=?",
            values: [businessUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results)
            }
        })
    })
}

export { get, getActive, getByBusiness };