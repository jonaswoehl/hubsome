// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import * as article from "../article/index.js";
const database = {
    article: article
}

function addArticle(cartUuid, articleUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "INSERT INTO cart_has_resource (cart_uuid, resource_uuid, resource) VALUES (?, ?, ?)",
            values: [cartUuid, articleUuid, "article"]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getArticle(cartUuid) {
    return new Promise(async function(resolve, reject) {
        function getArticleUuid(cartUuid) {
            return new Promise(function(resolve, reject) {
              connection.query({
                sql: "SELECT * FROM cart_has_resource WHERE cart_uuid=? AND resource=?",
                values: [cartUuid, "article"]
              }, function(error, results, fields) {
                if (error) {
                  reject(error)
                } else {
                  resolve(results)
                }
              })
            })
          }
          const articleUuid = await getArticleUuid(cartUuid);
          const tmpArray = [];
          if (articleUuid.length > 0) {
            await Promise.all(articleUuid.map(async function(item) {
              tmpArray.push(await database.article.data.get(item.resource_uuid))
            }))
          }
          resolve(tmpArray);
    })
}

function removeArticle(cartUuid, articleUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "DELETE FROM cart_has_resource WHERE cart_uuid=? AND resource_uuid=? AND resource=?",
      values: [cartUuid, articleUuid, "article"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

export {addArticle, getArticle, removeArticle};