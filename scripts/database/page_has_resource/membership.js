// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  membership: require("../membership"),
  setup: require("../setup")
}
const shared = require("../../shared");

function clear(pageUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "DELETE FROM page_has_resource WHERE page_uuid=? AND resource=?",
      values: [pageUuid, "membership"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function getPage() {

}

function getMembership(pageUuid) {
  return new Promise(async function(resolve, reject) {
    // get all memberships associated with the page
    function getMembershipUuid(pageUuid) {
      return new Promise(function(resolve, reject) {
        database.setup.connection.query({
          sql: "SELECT * FROM page_has_resource WHERE page_uuid=? AND resource=?",
          values: [pageUuid, "membership"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let membershipUuid = await getMembershipUuid(pageUuid);
    let tmpArray = [];
    membershipUuid.forEach(async function(item, index) {
      tmpArray.push(await database.membership.data.get(item.resource_uuid))
    })
    resolve(tmpArray)
  })
}

function removePage() {

}

function removeMembership() {

}

function update(pageUuid, membershipArray) {
  return new Promise(async function(resolve, reject) {
    // clear all entries associated with the page uuid
    await clear(pageUuid);
    if (membershipArray.length > 0) {
      // recreate the entries again
      // initialize the array for bulk inserting into the database
      let insertArray = [];
      // add all rows to be inserted into the array
      membershipArray.forEach(function(item) {
        insertArray.push([pageUuid, item, "membership"])
      })
      database.setup.connection.query({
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

module.exports = {
  clear: clear,
  getPage: getPage,
  getMembership: getMembership,
  removePage: removePage,
  removeMembership: removeMembership,
  update: update
}
