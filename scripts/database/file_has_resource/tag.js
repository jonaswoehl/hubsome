// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  setup: require("../setup"),
  tag: require("../tag")
}
const shared = require("../../shared");

function clear(fileUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "DELETE FROM file_has_resource WHERE file_uuid=? AND resource=?",
      values: [fileUuid, "tag"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function getTag(fileUuid) {
  return new Promise(async function(resolve, reject) {
    function getTagUuid(fileUuid) {
      return new Promise(function(resolve, reject) {
        database.setup.connection.query({
          sql: "SELECT * FROM file_has_resource WHERE file_uuid=? AND resource=?",
          values: [fileUuid, "tag"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let tagUuid = await getTagUuid(fileUuid);
    let tmpArray = [];
    if (tagUuid.length > 0) {
      tagUuid.forEach(async function(item, index) {
        tmpArray.push(await database.tag.data.get(item.resource_uuid));
        if (index == tagUuid.length - 1) {
          resolve(tmpArray)
        }
      })
    } else {
      resolve()
    }
  })
}

function update(fileUuid, tagArray) {
  return new Promise(async function(resolve, reject) {
    await clear(fileUuid);
    shared.debug("tagArray", tagArray)
    if (tagArray.length > 0) {
      // recreate the entries again
      // initialize the array for bulk inserting into the database
      let insertArray = [];
      // add all rows to be inserted to the array
      tagArray.forEach(function(item) {
        insertArray.push([fileUuid, item, "tag"])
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
  getTag: getTag,
  update: update
}
