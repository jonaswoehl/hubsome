// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";


function get() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM token"
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

function clearExpired() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "DELETE FROM token WHERE NOW() >= expires_at"
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

export {get, clearExpired};