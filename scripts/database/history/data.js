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

function getByResource(resource, resourceUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM history WHERE resource=? AND resource_uuid=?",
      values: [resource, resourceUuid]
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
  create: create,
  getByResource: getByResource
}
