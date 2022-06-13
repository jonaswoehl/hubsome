// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  advisor: require("../advisor"),
  business: require("../business"),
  division: require("../division"),
  member: require("../member"),
  membership: require("../membership"),
  role: require("../role"),
  setup: require("../setup"),
  user: require("../user")
}
const shared = require("../../shared");

function clearByEmail(emailUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "DELETE FROM email_has_resource WHERE email_uuid=?",
      values: [emailUuid]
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
      sql: "SELECT * FROM email_has_resource"
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

function getByEmail(emailUuid, mode) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM email_has_resource WHERE email_uuid=?",
      values: [emailUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        switch(mode) {
          case "list":
            if (results.length > 0) {
              resolve(results)
            } else {
              resolve(null)
            }
            break;
          default:
            if (results.length > 0) {
              // initialize the array that will hold the resources sorted by name
              let sorted = {};
              await Promise.all(results.map(async function(resultItem) {
                if (resultItem.resource in sorted == false) {
                  sorted[resultItem.resource] = [];
                }
                sorted[resultItem.resource].push(await database[resultItem.resource].data.get(resultItem.resource_uuid))
              }))
              resolve(sorted)
            } else {
              // there were no resources linked to the email
              resolve(null)
            }
            break;
        }
      }
    })
  })
}

module.exports = {
  clearByEmail: clearByEmail,
  get: get,
  getByEmail: getByEmail
}
