import connection from "./connection.js";
import * as shared from "../../shared/index.js";

function getTableAll() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SHOW TABLES"
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

export {getTableAll};