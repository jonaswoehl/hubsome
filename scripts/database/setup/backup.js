const database = {
  setup: {
    connection: require("./connection")
  }
}
const shared = require("../../shared");

function getTableAll() {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SHOW TABLES"
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

module.exports = {
  getTableAll: getTableAll
}
