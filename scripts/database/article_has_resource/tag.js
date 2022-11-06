// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as article from "../article/index.js";
import * as tag from "../tag/index.js";
const database = {
  article: article,
  tag: tag
}
import * as shared from "../../shared/index.js";

function clear(articleUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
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

function getArticle(tagUuid) {
  return new Promise(async function(resolve, reject) {
    function getArticleUuid(tagUuid) {
      return new Promise(function(resolve, reject) {
        connection.query({
          sql: "SELECT * FROM article_has_resource WHERE resource_uuid=? AND resource=?",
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
    let articleUuid = await getArticleUuid(tagUuid);
    let tmpArray = null;
    if (articleUuid.length > 0) {
      tmpArray = [];
      await Promise.all(articleUuid.map(async function(item) {
        const articleData = await database.article.data.get(item.article_uuid);
        await database.article.shared.extend(articleData);
        tmpArray.push(articleData);
      }))
    }
    resolve(tmpArray)
  })
}

function getTag(articleUuid) {
  return new Promise(async function(resolve, reject) {
    // get all memberships associated with the post
    function getTagUuid(articleUuid) {
      return new Promise(function(resolve, reject) {
        connection.query({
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
    if (tagArray !== null && tagArray.length > 0) {
      let insertArray = [];
      tagArray.forEach(function(item) {
        if (item !== null) {
          insertArray.push([articleUuid, item, "tag"])
        }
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

export {getArticle, getTag, update};