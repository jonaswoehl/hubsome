// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import * as article from "../article/index.js";
import * as cart from "../cart/index.js";
const database = {
    article: article,
    cart: cart
}

function addArticle(cartUuid, articleUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "INSERT INTO cart_has_resource (cart_uuid, resource_uuid, resource) VALUES (?, ?, ?)",
            values: [cartUuid, articleUuid, "article"]
        }, async function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
              await database.cart.data.updateTimestamp(cartUuid);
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
              const articleData = await database.article.data.get(item.resource_uuid);
              await database.article.shared.extend(articleData);
              tmpArray.push(articleData)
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
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        await database.cart.data.updateTimestamp(cartUuid);
        resolve()
      }
    })
  })
}

export {addArticle, getArticle, removeArticle};