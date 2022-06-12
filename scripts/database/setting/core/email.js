// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  setup: require("../../setup")
};
const shared = require("../../../shared");

function get() {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM setting WHERE kind=? AND type=?",
      values: ["core", "email"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        try {
          results[0].data = JSON.parse(results[0].data)
        } catch(error) {
          reject(error)
        }
        resolve(results[0].data)
      }
    })
  })
}

module.exports = {
  get: get
}
