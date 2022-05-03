// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  setup: require("../setup")
}
const helper = {
  date: require("../../helper/date.js")
};
const shared = require("../../shared");

function get() {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM history"
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

function getByResource(resource, event, groupBy) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM history WHERE resource=? AND event=?",
      values: [resource, event]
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
  get: get,
  getByResource: getByResource
}
