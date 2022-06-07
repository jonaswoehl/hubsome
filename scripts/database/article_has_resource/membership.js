// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  membership: require("../membership"),
  setup: require("../setup")
}
const shared = require("../../shared");

function clear(articleUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "DELETE FROM article_has_resource WHERE article_uuid=? AND resource=?",
      values: [articleUuid, "membership"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function getMembership(articleUuid) {
  return new Promise(async function(resolve, reject) {
    // get all memberships associated with the post
    function getMembershipUuid(articleUuid) {
      return new Promise(function(resolve, reject) {
        database.setup.connection.query({
          sql: "SELECT * FROM article_has_resource WHERE article_uuid=? AND resource=?",
          values: [articleUuid, "membership"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let membershipUuid = await getMembershipUuid(articleUuid);
    let tmpArray = [];
    if (membershipUuid.length > 0) {
      await Promise.all(membershipUuid.map(async function(item) {
        tmpArray.push(await database.membership.data.get(item.resource_uuid))
      }))
    }
    resolve(tmpArray)
  })
}

function update(articleUuid, membershipArray) {
  return new Promise(async function(resolve, reject) {
    await clear(articleUuid);
    if (membershipArray.length > 0) {
      let insertArray = [];
      membershipArray.forEach(function(item) {
        insertArray.push([articleUuid, item, "membership"])
      })
      database.setup.connection.query({
        sql: "INSERT INTO article_has_resource (article_uuid, resource_uuid, resource) VALUES ?",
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
