/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database
*/
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/*
get the information of a particular gender by its uuid
usage:
  database.gender.data.get([genderUuid])
*/
function get(genderUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM gender WHERE uuid=?",
      values: [genderUuid]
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