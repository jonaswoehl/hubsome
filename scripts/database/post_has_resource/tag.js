// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  setup: require("../setup"),
  tag: require("../tag"),
  post: require("../post")
}
const shared = require("../../shared");

function clear(postUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "DELETE FROM post_has_resource WHERE post_uuid=? AND resource=?",
      values: [postUuid, "tag"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function getPost(tagUuid) {
  return new Promise(async function(resolve, reject) {
    function getPostUuid(tagUuid) {
      return new Promise(function(resolve, reject) {
        database.setup.connection.query({
          sql: "SELECT * FROM post_has_resource WHERE resource_uuid=? AND resource=?",
          values: [tagUuid, "tag"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let postUuid = await getPostUuid(tagUuid);
    let tmpArray = [];
    await Promise.all(postUuid.map(async function(item) {
      tmpArray.push(await database.post.data.get(item.post_uuid))
    }))
    resolve(tmpArray);
  })
}

function getTag(postUuid) {
  return new Promise(async function(resolve, reject) {
    function getTagUuid(postUuid) {
      return new Promise(function(resolve, reject) {
        database.setup.connection.query({
          sql: "SELECT * FROM post_has_resource WHERE post_uuid=? AND resource=?",
          values: [postUuid, "tag"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let tagUuid = await getTagUuid(postUuid);
    let tmpArray = [];
    tagUuid.forEach(async function(item) {
      tmpArray.push(await database.tag.data.get(item.resource_uuid))
    })
    resolve(tmpArray)
  })
}

function removePost() {

}

function removeTag() {

}

function update(postUuid, tagArray) {
  return new Promise(async function(resolve, reject) {
    // clear all entries associated with the post uuid
    await clear(postUuid);
    if (tagArray.length > 0) {
      // recreate the entries again
      // initialize the array for bulk inserting into the database
      let insertArray = [];
      // add all rows to be inserted into the array
      tagArray.forEach(function(item) {
        insertArray.push([postUuid, item, "tag"])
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
  getTag: getTag,
  removePost: removePost,
  removeTag: removeTag,
  update: update
}
