import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

function get(genderUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM gender WHERE uuid=?",
            values: [genderUuid]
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

export {get};