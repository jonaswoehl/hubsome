// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  article: require("../article"),
  setup: require("../setup")
}
const shared = require("../../shared");

function clear(articleUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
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

function getArticle(articleUuid) {
  return new Promise(async function(resolve, reject) {
    function getArticleVersionUuid(articleUuid) {
      return new Promise(function(resolve, reject) {
        database.setup.connection.query({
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
    let articleVersionUuid = await getArticleVersionUuid(articleUuid);
    let tmpArray = [];
    if (articleVersionUuid.length > 0) {
      await Promise.all(articleVersionUuid.map(async function(item) {
        tmpArray.push(await database.article.data.get(item.resource_uuid))
      }))
    }
    resolve(tmpArray)
  })
}

function getArticleParent(articleUuid) {
  return new Promise(async function(resolve, reject) {
    function getArticleParentUuid(articleUuid) {
      return new Promise(function(resolve, reject) {
        database.setup.connection.query({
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
    let articleParentUuid = await getArticleParentUuid(articleUuid);
    let tmpArray = [];
    if (articleParentUuid.length > 0) {
      await Promise.all(articleParentUuid.map(async function(item) {
        tmpArray.push(await database.article.data.get(item.article_uuid))
      }))
    }
    resolve(tmpArray)
  })
}

function update(articleUuid, articleArray) {
  return new Promise(async function(resolve, reject) {
    await clear(articleUuid);
    if (articleArray.length > 0) {
      let insertArray = [];
      articleArray.forEach(function(item) {
        insertArray.push([articleUuid, item, "article"])
      })
      database.setup.connection.query({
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

module.exports = {
  getArticle: getArticle,
  getArticleParent: getArticleParent,
  update: update,
}
