// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as file from "../file/index.js";
import * as page from "../page/index.js";
const database = {
  page: page,
  file: file
}
import * as shared from "../../shared/index.js";

function clear(pageUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "DELETE FROM page_has_resource WHERE page_uuid=? AND resource=?",
      values: [pageUuid, "file"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function create(fileUuid, pageUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "INSERT INTO page_has_resource (page_uuid, resource_uuid, resource) Values (?, ?, ?)",
            values: [pageUuid, fileUuid, "file"]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getPage(fileUuid) {
  return new Promise(async function(resolve, reject) {
    function getPageUuid(fileUuid) {
      return new Promise(function(resolve, reject) {
        connection.query({
          sql: "SELECT * FROM page_has_resource WHERE resource_uuid=? AND resource=?",
          values: [fileUuid, "file"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let pageUuid = await getPageUuid(fileUuid);
    let tmpArray = null;
    if (pageUuid.length > 0) {
      tmpArray = [];
      await Promise.all(pageUuid.map(async function(item) {
        tmpArray.push(await database.page.data.get(item.page_uuid))
      }))
    }
    resolve(tmpArray)
  })
}

function getFile(pageUuid) {
  return new Promise(async function(resolve, reject) {
    // get all files associated with the post
    function getFileUuid(pageUuid) {
      return new Promise(function(resolve, reject) {
        connection.query({
          sql: "SELECT * FROM page_has_resource WHERE page_uuid=? AND resource=?",
          values: [pageUuid, "file"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let fileUuid = await getFileUuid(pageUuid);
    let tmpArray = null;
    if (fileUuid.length > 0) {
      tmpArray = [];
      await Promise.all(fileUuid.map(async function(item) {
        tmpArray.push(await database.file.data.get(item.resource_uuid))
      }))
    }
    resolve(tmpArray)
  })
}

function removeFile(fileUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM page_has_resource WHERE resource_uuid=? AND resource=?",
            values: [fileUuid, "file"]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results)
            }
        })
    })
}

function update(pageUuid, fileArray) {
  return new Promise(async function(resolve, reject) {
    await clear(pageUuid);
    if (fileArray.length > 0) {
      let insertArray = [];
      fileArray.forEach(function(item) {
        insertArray.push([pageUuid, item, "file"])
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

export {create, getPage, getFile, removeFile, update};