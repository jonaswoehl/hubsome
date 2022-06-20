// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. connection
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

function get(componentUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM component WHERE uuid=?",
      values: [componentUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0])
      }
    })
  })
}

export {get};