/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database
*/
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";


/*
returns an array with all registered roles in the database
usage:
  database.role.all.get()
*/
function get() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM setting"
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

export {get};