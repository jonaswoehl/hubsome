// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  setup: require("../setup")
}
const shared = require("../../shared");

function clearByResourceGroup(resourceGroup) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "DELETE FROM file WHERE resource_group=?",
      values: [resourceGroup]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function get() {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM file"
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

function getByPath(path) {
  return new Promise(function(resolve, reject) {
    shared.debug("path", path)
    database.setup.connection.query({
      sql: "SELECT * FROM file WHERE path=?",
      values: [path]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        shared.debug("fileResults", results)
        resolve(results)
      }
    })
  })
}


module.exports = {
  clearByResourceGroup: clearByResourceGroup,
  get: get,
  getByPath: getByPath
}
