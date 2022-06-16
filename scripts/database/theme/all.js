// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
    setup: require("../setup")
  }
const shared = require("../../shared");

function getActive() {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM theme WHERE active=?",
      values: [true]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          results[0].config = JSON.parse(results[0].config)
          resolve(results[0])
        } else {
          resolve(null)
        }
      }
    })
  })
}

module.exports = {
  getActive: getActive
}