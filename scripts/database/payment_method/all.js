import connection from "../setup/connection.js";

/**
 * 
 * @returns {Promise<import("@hubsome/types").PaymentMethod[] | null>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM payment_method"
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

export {
    get
}