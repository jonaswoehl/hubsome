// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as membership from "../membership/index.js";
const database = {
  membership: membership
}
import * as shared from "../../shared/index.js";

function clear(emailUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "DELETE FROM email_has_resource WHERE email_uuid=? AND resource=?",
      values: [emailUuid, "membership"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function getMembership(emailUuid) {
  return new Promise(async function(resolve, reject) {
    function getMembershipUuid(emailUuid) {
      return new Promise(function(resolve, reject) {
        connection.query({
          sql: "SELECT * FROM email_has_resource WHERE email_uuid=? AND resource=?",
          values: [emailUuid, "membership"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let membershipUuid = await getMembershipUuid(emailUuid);
    let tmpArray = [];
    if (membershipUuid.length > 0) {
      membershipUuid.forEach(async function(item, index) {
        tmpArray.push(await database.membership.data.get(item.resource_uuid))
        if (index == membershipUuid.length - 1) {
          resolve(tmpArray)
        }
      })
    } else {
      resolve()
    }
  })
}

function update(emailUuid, membershipArray) {
  return new Promise(async function(resolve, reject) {
    await clear(emailUuid);
    if (membershipArray.length > 0) {
      // recreate the entries again
      // initialize the array for bulk inserting into the database
      let insertArray = [];
      // add all rows to be inserted to the array
      membershipArray.forEach(function(item) {
        insertArray.push([emailUuid, item, "membership"])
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

export {getMembership, update};