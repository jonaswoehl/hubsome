// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  setup: require("../setup")
}
const shared = require("../../shared");

function get(tokenUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM token WHERE uuid=?",
      values: [tokenUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0])
      }
    })
  })
}

function getByToken(token) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM token WHERE token=?",
      values: [token]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0])
      }
    })
  })
}

function remove(tokenUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "DELETE FROM token WHERE uuid=?",
      values: [tokenUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

module.exports = {
  get: get,
  getByToken: getByToken,
  remove: remove
}
