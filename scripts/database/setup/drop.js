const database = require("./connection.js");
const tables = require("./tables.js");

// drop a table with a given name
function table(tableName) {
  return new Promise(function(resolve, reject) {
    database.query({
      sql: tables[tableName].dropQuery
    }, function(error, results, fields) {
      if (error) {
        console.log("error while dropping table '" + tableName + "': " + error);
        reject(error)
      } else {
        console.log("dropped table '" + tableName + "' successfully")
        resolve()
      }
    })
  })
}


module.exports = {
  table: table
}
