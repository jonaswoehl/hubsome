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

function getByResource(resource, resourceUuid, groupBy) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM history WHERE resource=? AND resource_uuid=?",
      values: [resource, resourceUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0 && groupBy !== undefined) {
          resolve(await shared.date.group(results, groupBy))
        } else {
          // when no grouping method was defined
          resolve(results)
        }
      }
    })
  })
}

module.exports = {
  create: create,
  getByResource: getByResource
}
