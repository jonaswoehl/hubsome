// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as articleData from "../article/data.js";
import * as articleShared from "../article/shared.js";
const database = {
  article: {
    data: articleData,
    shared: articleShared
  }
}
import * as shared from "../../shared/index.js";

function clear(articleUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "DELETE FROM article_has_resource WHERE article_uuid=? AND resource=?",
      values: [articleUuid, "article"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function getArticleChildren(articleUuid) {
  return new Promise(async function(resolve, reject) {
    function getArticleChildrenUuid(articleUuid) {
      return new Promise(function(resolve, reject) {
        connection.query({
          sql: "SELECT * FROM article_has_resource WHERE article_uuid=? AND resource=?",
          values: [articleUuid, "article"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    const articleChildrenUuid = await getArticleChildrenUuid(articleUuid);
    let tmpArray = null;
    if (articleChildrenUuid.length > 0) {
      tmpArray = [];
      await Promise.all(articleChildrenUuid.map(async function(item) {
        const articleData = await database.article.data.get(item.resource_uuid);
        await database.article.shared.extend(articleData);
        tmpArray.push(articleData)
      }))
    }
    resolve(tmpArray)
  })
}

function getArticleParent(articleUuid) {
  return new Promise(async function(resolve, reject) {
    function getArticleParentUuid(articleUuid) {
      return new Promise(function(resolve, reject) {
        connection.query({
          sql: "SELECT * FROM article_has_resource WHERE resource_uuid=? AND resource=?",
          values: [articleUuid, "article"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    const articleParentUuid = await getArticleParentUuid(articleUuid);
    let tmpArray = null;
    if (articleParentUuid.length > 0) {
      tmpArray = [];
      await Promise.all(articleParentUuid.map(async function(item) {
        const articleData = await database.article.data.get(item.article_uuid);
        await database.article.shared.extend(articleData);
        tmpArray.push(articleData)
      }))
    }
    resolve(tmpArray)
  })
}

function update(articleUuid, articleArray) {
  return new Promise(async function(resolve, reject) {
    await clear(articleUuid);
    if (articleArray !== null && articleArray.length > 0) {
      let insertArray = [];
      articleArray.forEach(function(item) {
        insertArray.push([articleUuid, item, "article"])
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

export {getArticleChildren, getArticleParent, update};