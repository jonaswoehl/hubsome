// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";

function get(promotionUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM promotion WHERE uuid=?",
            values: [promotionUuid]
        }, function(error, results, fields) {
            if (error) {
                return reject()
            }
            if (results.length > 0) {
                resolve(results[0])
            } else {
                resolve(null)
            }
        })
    })
}

function create() {
    return new Promise(function(resolve, reject) {

    })
}

export {
    create,
    get
};