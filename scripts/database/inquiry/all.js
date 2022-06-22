// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

function get() {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM inquiry"
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                shared.debug("select result", results)
                if (results.length > 0) {
                    results.forEach(function(item) {
                        item.conversation = JSON.parse(item.conversation);
                        item.config = JSON.parse(item.config);
                    })
                }
                shared.debug("results before resolve", results)
                resolve(results)
            }
        })
    })
}

export {get};