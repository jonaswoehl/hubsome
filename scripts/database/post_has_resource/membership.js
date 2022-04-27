// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  membership: require("../membership"),
  post: require("../post"),
  setup: require("../setup")
}
const shared = require("../../shared");

function clear(postUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "DELETE FROM post_has_resource WHERE post_uuid=? AND resource=?",
      values: [postUuid, "membership"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function getPost(membershipUuid) {
  return new Promise(async function(resolve, reject) {
    if (membershipUuid) {
      function getPostUuid(membershipUuid) {
        return new Promise(function(resolve, reject) {
          database.setup.connection.query({
            sql: "SELECT * FROM post_has_resource WHERE resource_uuid=? AND resource=?",
            values: [membershipUuid, "membership"]
          }, function(error, results, fields) {
            if (error) {
              reject(error)
            } else {
              shared.debug("select results membership with uuid " + membershipUuid, results)
              resolve(results)
            }
          })
        })
      }
      let postUuid = await getPostUuid(membershipUuid);
      let tmpArray = [];
      if (postUuid.length > 0) {
        postUuid.forEach(async function(item, index) {
          tmpArray.push(await database.post.data.get(item.post_uuid))
          if (index == postUuid.length - 1) {
            shared.debug("resolve tmpArray", tmpArray)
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

function getMembership(postUuid) {
  return new Promise(async function(resolve, reject) {
    // get all memberships associated with the post
    function getMembershipUuid(postUuid) {
      return new Promise(function(resolve, reject) {
        database.setup.connection.query({
          sql: "SELECT * FROM post_has_resource WHERE post_uuid=? AND resource=?",
          values: [postUuid, "membership"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let membershipUuid = await getMembershipUuid(postUuid);
    let tmpArray = [];
    membershipUuid.forEach(async function(item, index) {
      tmpArray.push(await database.membership.data.get(item.resource_uuid))
    })
    resolve(tmpArray)
  })
}

function removePost() {

}

function removeMembership() {

}

function update(postUuid, membershipArray) {
  return new Promise(async function(resolve, reject) {
    // clear all entries associated with the post uuid
    await clear(postUuid);
    if (membershipArray.length > 0) {
      // recreate the entries again
      // initialize the array for bulk inserting into the database
      let insertArray = [];
      // add all rows to be inserted into the array
      membershipArray.forEach(function(item) {
        insertArray.push([postUuid, item, "membership"])
      })
      database.setup.connection.query({
        sql: "INSERT INTO post_has_resource (post_uuid, resource_uuid, resource) VALUES ?",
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
  getPost: getPost,
  getMembership: getMembership,
  removePost: removePost,
  removeMembership: removeMembership,
  update: update
}
