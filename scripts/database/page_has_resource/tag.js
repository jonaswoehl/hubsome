// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  tag: require("../tag"),
  setup: require("../setup")
}
const shared = require("../../shared");

function clear(pageUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "DELETE FROM page_has_resource WHERE page_uuid=? AND resource=?",
      values: [pageUuid, "tag"]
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

function getTag(pageUuid) {
  return new Promise(async function(resolve, reject) {
    // get all tags associated with the page
    function getTagUuid(pageUuid) {
      return new Promise(function(resolve, reject) {
        database.setup.connection.query({
          sql: "SELECT * FROM page_has_resource WHERE page_uuid=? AND resource=?",
          values: [pageUuid, "tag"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let tagUuid = await getTagUuid(pageUuid);
    let tmpArray = [];
    if (tagUuid.length > 0) {
      tagUuid.forEach(async function(item, index) {
        tmpArray.push(await database.tag.data.get(item.resource_uuid))
        if (index == tagUuid.length - 1) {
          resolve(tmpArray)
        }
      })
    } else {
      resolve([])
    }
  })
}

function removePage() {

}

function removeTag() {

}

function update(pageUuid, tagArray) {
  return new Promise(async function(resolve, reject) {
    // clear all entries associated with the page uuid
    await clear(pageUuid);
    if (tagArray.length > 0) {
      // recreate the entries again
      // initialize the array for bulk inserting into the database
      let insertArray = [];
      // add all rows to be inserted into the array
      tagArray.forEach(function(item) {
        insertArray.push([pageUuid, item, "tag"])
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
  getTag: getTag,
  removePage: removePage,
  removeTag: removeTag,
  update: update
}
