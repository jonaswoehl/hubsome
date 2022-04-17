// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  membership: require("../membership"),
  setup: require("../setup")
}
const shared = require("../../shared");

function clear(fileUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "DELETE FROM file_has_resource WHERE file_uuid=? AND resource=?",
      values: [fileUuid, "membership"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function getMembership(fileUuid) {
  return new Promise(async function(resolve, reject) {
    function getMembershipUuid(fileUuid) {
      return new Promise(function(resolve, reject) {
        database.setup.connection.query({
          sql: "SELECT * FROM file_has_resource WHERE file_uuid=? AND resource=?",
          values: [fileUuid, "membership"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let membershipUuid = await getMembershipUuid(fileUuid);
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

function update(fileUuid, membershipArray) {
  return new Promise(async function(resolve, reject) {
    await clear(fileUuid);
    if (membershipArray.length > 0) {
      // recreate the entries again
      // initialize the array for bulk inserting into the database
      let insertArray = [];
      // add all rows to be inserted to the array
      membershipArray.forEach(function(item) {
        insertArray.push([fileUuid, item, "membership"])
      })
      database.setup.connection.query({
        sql: "INSERT INTO file_has_resource (file_uuid, resource_uuid, resource) VALUES ?",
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

module.exports = {
  getMembership: getMembership,
  update: update
}
