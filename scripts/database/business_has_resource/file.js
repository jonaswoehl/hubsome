// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";

function removeFile(fileUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM business_has_resource WHERE resource_uuid=? AND resource=?",
            values: [fileUuid, "file"]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results)
            }
        })
    })
}

export {removeFile}