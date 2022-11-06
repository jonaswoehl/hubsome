// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as membership from "../membership/index.js";
import * as article from "../article/index.js";
const database = {
  article: article,
  membership: membership
}
import * as shared from "../../shared/index.js";

function clear(articleUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "DELETE FROM article_has_resource WHERE article_uuid=? AND resource=?",
      values: [articleUuid, "membership"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function getArticle(membershipUuid) {
  return new Promise(async function(resolve, reject) {
    function getArticleUuid(membershipUuid) {
      return new Promise(function(resolve, reject) {
        connection.query({
          sql: "SELECT * FROM article_has_resource WHERE resource_uuid=? AND resource=?",
          values: [membershipUuid, "membership"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let articleUuid = await getArticleUuid(membershipUuid);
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

function getMembership(articleUuid) {
  return new Promise(async function(resolve, reject) {
    // get all memberships associated with the post
    function getMembershipUuid(articleUuid) {
      return new Promise(function(resolve, reject) {
        connection.query({
          sql: "SELECT * FROM article_has_resource WHERE article_uuid=? AND resource=?",
          values: [articleUuid, "membership"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let membershipUuid = await getMembershipUuid(articleUuid);
    let tmpArray = null;
    if (membershipUuid.length > 0) {
      tmpArray = [];
      await Promise.all(membershipUuid.map(async function(item) {
        tmpArray.push(await database.membership.data.get(item.resource_uuid))
      }))
    }
    resolve(tmpArray)
  })
}

function update(articleUuid, membershipArray) {
  return new Promise(async function(resolve, reject) {
    await clear(articleUuid);
    if (membershipArray !== null && membershipArray.length > 0) {
      let insertArray = [];
      membershipArray.forEach(function(item) {
        insertArray.push([articleUuid, item, "membership"])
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

export {getArticle, getMembership, update};