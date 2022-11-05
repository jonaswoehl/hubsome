// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as page from "../page/index.js";
import * as post from "../post/index.js";
import * as navigationShared from "./shared.js";
const database = {
  navigation: {
    shared: navigationShared
  },
  page: page,
  post: post
}
import * as shared from "../../shared/index.js";

function create(resourceGroup, code, name, userUuid, uuid) {
  return new Promise(function(resolve, reject) {
    if (uuid == undefined) {
      uuid = shared.uuid.create();
    }
    connection.query({
      sql: "INSERT INTO navigation (uuid, resource_group, code, name, created_by) VALUES (?, ?, ?, ?, ?)",
      values: [uuid, resourceGroup, code, name, userUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function get(navigationUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM navigation WHERE uuid=?",
      values: [navigationUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          await database.navigation.shared.extendNavigaion(results[0]);
          resolve(results[0])
        } else {
          resolve(null)
        }
      }
    })
  })
}

function getByCode(code) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM navigation WHERE code=?",
      values: [code]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          await database.navigation.shared.extendNavigaion(results[0]);
          resolve(results[0])
        } else {
          resolve(null)
        }
      }
    })
  })
}

function remove(navigationUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "DELETE FROM navigation WHERE uuid=?",
      values: [navigationUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function update(navigationUuid, resourceGroup, code, name, section, userUuid) {
  return new Promise(async function(resolve, reject) {
    connection.query({
      sql: "UPDATE navigation SET resource_group=?, code=?, name=?, section=?, updated_by=? WHERE uuid=?",
      values: [resourceGroup, code, name, JSON.stringify(section), userUuid, navigationUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })

  })
}

export {create, get, getByCode, remove, update};