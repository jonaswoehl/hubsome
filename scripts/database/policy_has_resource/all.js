import connection from "../setup/connection.js";

function get(policyUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM policy_has_resource WHERE policy_uuid=?",
            values: [policyUuid]
        }, function (error, results, fields) {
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

function getByResource(policyUuid, resource) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM policy_has_resource WHERE policy_uuid=? AND resource=?",
            values: [policyUuid, resource]
        }, function (error, results, fields) {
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

function clear (policyUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM policy_has_resource WHERE policy_uuid=?",
            values: [policyUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {
    get,
    getByResource,
    clear
}