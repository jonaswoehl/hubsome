import connection from "../setup/connection.js";

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} voucherUuid 
 * @returns {Promise<import("@hubsome/types").Voucher | null>}
 */
function get(voucherUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM voucher WHERE uuid=?",
            values: [voucherUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results[0])
                } else {
                    resolve(null)
                }
            }
        })
    })
}

export {get}