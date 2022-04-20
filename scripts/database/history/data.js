// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  setup: require("../setup")
}
const shared = require("../../shared");

function create(resource, resourceUuid, event) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "INSERT INTO history (resource, resource_uuid, event) VALUES (?, ?, ?)",
      values: [resource, resourceUuid, event]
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
  create: create
}
