// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as division from "../division/index.js";
const database = {
  division: division
}
import * as shared from "../../shared/index.js";

function clear(emailUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "DELETE FROM email_has_resource WHERE email_uuid=? AND resource=?",
      values: [emailUuid, "division"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function getDivision(emailUuid) {
  return new Promise(async function(resolve, reject) {
    function getDivisionUuid(emailUuid) {
      return new Promise(function(resolve, reject) {
        connection.query({
          sql: "SELECT * FROM email_has_resource WHERE email_uuid=? AND resource=?",
          values: [emailUuid, "division"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let divisionUuid = await getDivisionUuid(emailUuid);
    let tmpArray = [];
    if (divisionUuid.length > 0) {
      divisionUuid.forEach(async function(item, index) {
        tmpArray.push(await database.division.data.get(item.resource_uuid));
        if (index == divisionUuid.length - 1) {
          resolve(tmpArray)
        }
      })
    } else {
      resolve()
    }
  })
}

function update(emailUuid, divisionArray) {
  return new Promise(async function(resolve, reject) {
    await clear(emailUuid);
    if (divisionArray.length > 0) {
      // recreate the entries again
      // initialize the array for bulk inserting into the database
      let insertArray = [];
      // add all rows to be inserted to the array
      divisionArray.forEach(function(item) {
        insertArray.push([emailUuid, item, "division"])
      })
      connection.query({
        sql: "INSERT INTO email_has_resource (email_uuid, resource_uuid, resource) VALUES ?",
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

export {getDivision, update};