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

function getByResourceAndDate(resource, event, selector, groupBy) {
  let timeQuery;
  switch (selector) {
    case "previous_month":
      timeQuery = "YEAR(created_at) = YEAR(CURRENT_DATE - INTERVAL 1 MONTH) AND MONTH(created_at) = MONTH(CURRENT_DATE - INTERVAL 1 MONTH)";
      break;
    case "current_month":
      timeQuery = "YEAR(created_at) = YEAR(CURRENT_DATE) AND MONTH(created_at) = MONTH(CURRENT_DATE)";
      break;
  }
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM history WHERE resource=? AND event=? AND " + timeQuery,
      values: [resource, event]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        shared.debug("query results", results)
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
  getByResource: getByResource,
  getByResourceAndDate: getByResourceAndDate
}
