/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database.setup.connection
*/
const database = {
  setup: require("../setup")
}
const shared = require("../../shared");

function getBySessionId(sessionId) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM session WHERE session_id=?",
      values: [sessionId]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          resolve(results[0])
        } else {
          reject("no matching session_id found")
        }
      }
    })
  })
}

module.exports = {
  all: require("./all"),
  getBySessionId: getBySessionId
}
