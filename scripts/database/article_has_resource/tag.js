// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  tag: require("../tag"),
  setup: require("../setup")
}
const shared = require("../../shared");

function clear(articleUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "DELETE FROM article_has_resource WHERE article_uuid=? AND resource=?",
      values: [articleUuid, "tag"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function getTag(articleUuid) {
  return new Promise(async function(resolve, reject) {
    // get all memberships associated with the post
    function getTagUuid(articleUuid) {
      return new Promise(function(resolve, reject) {
        database.setup.connection.query({
          sql: "SELECT * FROM article_has_resource WHERE article_uuid=? AND resource=?",
          values: [articleUuid, "tag"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let tagUuid = await getTagUuid(articleUuid);
    let tmpArray = [];
    if (tagUuid.length > 0) {
      await Promise.all(tagUuid.map(async function(item) {
        tmpArray.push(await database.tag.data.get(item.resource_uuid))
      }))
    }
    resolve(tmpArray)
  })
}

function update(articleUuid, tagArray) {
  return new Promise(async function(resolve, reject) {
    await clear(articleUuid);
    if (tagArray.length > 0) {
      let insertArray = [];
      tagArray.forEach(function(item) {
        insertArray.push([articleUuid, item, "tag"])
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
  getTag: getTag,
  update: update
}
