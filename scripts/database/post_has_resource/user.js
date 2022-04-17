// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  setup: require("../setup"),
  user: require("../user")
}
const shared = require("../../shared");


function clear(postUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "DELETE FROM post_has_resource WHERE post_uuid=? AND resource=?",
      values: [postUuid, "user"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function getPost() {

}

function getUser(postUuid) {
  return new Promise(async function(resolve, reject) {
    function getUserUuid(postUuid) {
      return new Promise(function(resolve, reject) {
        database.setup.connection.query({
          sql: "SELECT * FROM post_has_resource WHERE post_uuid=? AND resource=?",
          values: [postUuid, "user"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let userUuid = await getUserUuid(postUuid);
    let tmpArray = [];
    userUuid.forEach(async function(item) {
      tmpArray.push(await database.user.data.get(item.resource_uuid))
    })
    resolve(tmpArray)
  })
}

function removePost() {

}

function removeUser() {

}

function update(postUuid, userArray) {
  return new Promise(async function(resolve, reject) {
    // clear all entries associated with the post uuid
    await clear(postUuid);
    if (userArray.length > 0) {
      // recreate the entries again
      // initialize the array for bulk inserting into the database
      let insertArray = [];
      // add all rows to be inserted into the array
      userArray.forEach(function(item) {
        insertArray.push([postUuid, item, "user"])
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
  getUser: getUser,
  removePost: removePost,
  removeUser: removeUser,
  update: update
}
