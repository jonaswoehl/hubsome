/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database
*/
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";


/*
returns an array of all registered users
usage:
  database.user.all.get()
*/
function get() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM user",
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

function getByRole(roleUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM user WHERE role_uuid=?",
      values: [roleUuid]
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

export {get, getByRole};
