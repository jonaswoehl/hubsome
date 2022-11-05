// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as pageShared from "./shared.js";
const database = {
  page: {
    shared: pageShared
  }
}

function get() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM page"
    }, async function(error, results, fields) {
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

function getPublic() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM page WHERE published=? AND restricted=?",
      values: [true, false]
    }, async function(error, results, fields) {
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

export {get, getPublic};