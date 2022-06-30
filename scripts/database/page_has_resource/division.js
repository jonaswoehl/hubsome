// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as division from "../division/index.js";
import * as page from "../page/index.js";
const database = {
  division: division
}
import * as shared from "../../shared/index.js";

function clear(pageUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "DELETE FROM page_has_resource WHERE page_uuid=? AND resource=?",
      values: [pageUuid, "division"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function getPage(divisionUuid) {
  return new Promise(async function(resolve, reject) {
    if (divisionUuid) {
      function getPageUuid(divisionUuid) {
        return new Promise(function(resolve, reject) {
          connection.query({
            sql: "SELECT * FROM page_has_resource WHERE resource_uuid=? AND resource=?",
            values: [divisionUuid, "division"]
          }, function(error, results, fields) {
            if (error) {
              reject(error)
            } else {
              resolve(results)
            }
          })
        })
      }
      let pageUuid = await getPageUuid(divisionUuid);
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

function getDivision(pageUuid) {
  return new Promise(async function(resolve, reject) {
    // get all divisions associated with the page
    function getDivisionUuid(pageUuid) {
      return new Promise(function(resolve, reject) {
        connection.query({
          sql: "SELECT * FROM page_has_resource WHERE page_uuid=? AND resource=?",
          values: [pageUuid, "division"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let divisionUuid = await getDivisionUuid(pageUuid);
    let tmpArray = [];
    if (divisionUuid.length > 0) {
      await Promise.all(divisionUuid.map(async function(item) {
        tmpArray.push(await database.division.data.get(item.resource_uuid));
      }))
      resolve(tmpArray)
    } else {
      resolve(null)
    }
  })
}

function removePage() {

}

function removeDivision() {

}

function update(pageUuid, divisionArray) {
  return new Promise(async function(resolve, reject) {
    // clear all entries associated with the page uuid
    await clear(pageUuid);
    if (divisionArray !== null && divisionArray.length > 0) {
      // recreate the entries again
      // initialize the array for bulk inserting into the database
      let insertArray = [];
      // add all rows to be inserted into the array
      divisionArray.forEach(function(item) {
        insertArray.push([pageUuid, item, "division"])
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

export {clear, getPage, getDivision, removePage, removeDivision, update};