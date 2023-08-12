/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database
*/
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/*
get an array of all memberships
Usage:
  database.membership.all.get();
*/
function get() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM membership ORDER BY name ASC"
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          resolve(results)
        } else {
          resolve(null)
        }
      }
    })
  })
}

export {get};
