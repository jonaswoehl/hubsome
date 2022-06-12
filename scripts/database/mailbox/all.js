// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  setup: require("../setup")
}
const shared = require("../../shared");

function get() {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM mailbox"
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          results.forEach(function(item) {
            item.password = shared.password.decrypt(item.password)
          })
        }
        resolve(results)
      }
    })
  })
}

module.exports = {
  get: get
}
