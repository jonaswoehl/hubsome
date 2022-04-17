const database = require("./connection.js");

function getColumn(tableName) {
  return new Promise(function(resolve, reject) {
    database.query({
      sql: "SHOW COLUMNS FROM ??",
      values: [tableName]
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
  getColumn: getColumn
}
