// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as file from "../file/index.js";
import * as article from "../article/index.js";
const database = {
  article: article,
  file: file
}
import * as shared from "../../shared/index.js";

function clear(articleUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "DELETE FROM article_has_resource WHERE article_uuid=? AND resource=?",
      values: [articleUuid, "file"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function create(fileUuid, articleUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "INSERT INTO article_has_resource (article_uuid, resource_uuid, resource) Values (?, ?, ?)",
            values: [articleUuid, fileUuid, "file"]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getArticle(fileUuid) {
  return new Promise(async function(resolve, reject) {
    function getArticleUuid(fileUuid) {
      return new Promise(function(resolve, reject) {
        connection.query({
          sql: "SELECT * FROM article_has_resource WHERE resource_uuid=? AND resource=?",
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
    let articleUuid = await getArticleUuid(fileUuid);
    let tmpArray = null;
    if (articleUuid.length > 0) {
      tmpArray = [];
      await Promise.all(articleUuid.map(async function(item) {
        const articleData = await database.article.data.get(item.article_uuid);
        await database.article.shared.extend(articleData);
        tmpArray.push(articleData)
      }))
    }
    resolve(tmpArray)
  })
}

function getFile(articleUuid) {
  return new Promise(async function(resolve, reject) {
    // get all files associated with the post
    function getFileUuid(articleUuid) {
      return new Promise(function(resolve, reject) {
        connection.query({
          sql: "SELECT * FROM article_has_resource WHERE article_uuid=? AND resource=?",
          values: [articleUuid, "file"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let fileUuid = await getFileUuid(articleUuid);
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
            sql: "DELETE FROM article_has_resource WHERE resource_uuid=? AND resource=?",
            values: [fileUuid, "file"]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function update(articleUuid, fileArray) {
  return new Promise(async function(resolve, reject) {
    await clear(articleUuid);
    if (fileArray.length > 0) {
      let insertArray = [];
      fileArray.forEach(function(item) {
        insertArray.push([articleUuid, item, "file"])
      })
      connection.query({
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

export {create, getArticle, getFile, removeFile, update};