// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as tag from "../tag/index.js";
const database = {
  tag: tag
}
import * as shared from "../../shared/index.js";

function clear(pageUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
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
        connection.query({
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
    const tagUuid = await getTagUuid(pageUuid);
    if (tagUuid.length > 0) {
      const tmpArray = [];
      tagUuid.forEach(async function(item, index) {
        tmpArray.push(await database.tag.data.get(item.resource_uuid))
        if (index == tagUuid.length - 1) {
          resolve(tmpArray)
        }
      })
    } else {
      resolve(null)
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
    if (tagArray !== null && tagArray.length > 0) {
      // recreate the entries again
      // initialize the array for bulk inserting into the database
      let insertArray = [];
      // add all rows to be inserted into the array
      tagArray.forEach(function(item) {
        insertArray.push([pageUuid, item, "tag"])
      })
      connection.query({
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

export {clear, getPage, getTag, removePage, removeTag, update};