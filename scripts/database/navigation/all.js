// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import * as navigationShared from "./shared.js";
const database = {
  navigation: {
    shared: navigationShared
  }
}

function get() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM navigation"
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

function getByResourceGroup(resourceGroup) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM navigation WHERE resource_group=?",
      values: [resourceGroup]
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

export {get, getByResourceGroup};