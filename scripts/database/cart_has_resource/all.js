import connection from "../setup/connection.js";

function get() {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM cart_has_resource"
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

function clear(cartUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM cart_has_resource WHERE cart_uuid=?",
            values: [cartUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

export {
    get,
    clear
}