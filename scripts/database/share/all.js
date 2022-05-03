// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  setup: require("../setup"),
  token: require("../token")
}
const shared = require("../../shared");

function get() {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM share"
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

function getByFile(fileUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM share WHERE resource=? AND resource_uuid=?",
      values: ["file", fileUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          let resultExtended = [];
          results.forEach(async function(resultItem, resultIndex) {
            resultItem.token_data = await database.token.data.get(resultItem.token_uuid);
            resultExtended.push(resultItem);
            if (resultIndex == results.length - 1) {
              resolve(results)
            }
          })
        } else {
          resolve(null)
        }
      }
    })
  })
}

module.exports = {
  get: get,
  getByFile: getByFile
}
