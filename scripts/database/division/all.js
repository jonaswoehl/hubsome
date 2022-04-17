/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database.setup.connection
*/
const database = {
  setup: require("../setup")
}
const shared = require("../../shared");


/*
get an array of all registered divisions
Usage:
  database.division.all.get();
*/
function get() {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM division ORDER BY name ASC"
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
  get: get
}
