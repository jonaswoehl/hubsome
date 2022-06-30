// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as role from "../role/index.js";
import * as page from "../page/index.js";
const database = {
  role: role
}
import * as shared from "../../shared/index.js";

function clear(pageUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "DELETE FROM page_has_resource WHERE page_uuid=? AND resource=?",
      values: [pageUuid, "role"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function getPage(roleUuid) {
  return new Promise(async function(resolve, reject) {
    if (roleUuid) {
      function getPageUuid(roleUuid) {
        return new Promise(function(resolve, reject) {
          connection.query({
            sql: "SELECT * FROM page_has_resource WHERE resource_uuid=? AND resource=?",
            values: [roleUuid, "role"]
          }, function(error, results, fields) {
            if (error) {
              reject(error)
            } else {
              resolve(results)
            }
          })
        })
      }
      let pageUuid = await getPageUuid(roleUuid);
      let tmpArray = [];
      if (pageUuid.length > 0) {
        pageUuid.forEach(async function(item, index) {
          tmpArray.push(await database.page.data.get(item.page_uuid))
          if (index == pageUuid.length - 1) {
            resolve(tmpArray)
          }
        })
      } else {
        resolve()
      }
    } else {
      resolve()
    }
  })
}

function getRole(pageUuid) {
  return new Promise(async function(resolve, reject) {
    // get all roles associated with the page
    function getRoleUuid(pageUuid) {
      return new Promise(function(resolve, reject) {
        connection.query({
          sql: "SELECT * FROM page_has_resource WHERE page_uuid=? AND resource=?",
          values: [pageUuid, "role"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let roleUuid = await getRoleUuid(pageUuid);
    let tmpArray = [];
    if (roleUuid.length > 0) {
      await Promise.all(roleUuid.map(async function(item) {
        tmpArray.push(await database.role.data.get(item.resource_uuid));
      }))
      resolve(tmpArray)
    } else {
      resolve(null)
    }
  })
}

function removePage() {

}

function removeRole() {

}

function update(pageUuid, roleArray) {
  return new Promise(async function(resolve, reject) {
    // clear all entries associated with the page uuid
    await clear(pageUuid);
    if (roleArray !== null && roleArray.length > 0) {
      // recreate the entries again
      // initialize the array for bulk inserting into the database
      let insertArray = [];
      // add all rows to be inserted into the array
      roleArray.forEach(function(item) {
        insertArray.push([pageUuid, item, "role"])
      })
      connection.query({
        sql: "INSERT INTO page_has_resource (page_uuid, resource_uuid, resource) VALUES ?",
        values: [insertArray]
      }, function(error, results, fields) {
        if (error) {
          reject(error)
        } else {
          resolve()
        }
      })
    } else {
      resolve()
    }
  })
}

export {clear, getPage, getRole, removePage, removeRole, update};