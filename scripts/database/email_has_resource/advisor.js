// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  advisor: require("../advisor"),
  setup: require("../setup")
}
const shared = require("../../shared");

function clear(emailUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "DELETE FROM email_has_resource WHERE email_uuid=? AND resource=?",
      values: [emailUuid, "advisor"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function getAdvisor(emailUuid) {
  return new Promise(async function(resolve, reject) {
    function getAdvisorUuid(emailUuid) {
      return new Promise(function(resolve, reject) {
        database.setup.connection.query({
          sql: "SELECT * FROM email_has_resource WHERE email_uuid=? AND resource=?",
          values: [emailUuid, "advisor"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let advisorUuid = await getAdvisorUuid(emailUuid);
    let tmpArray = [];
    if (advisorUuid.length > 0) {
      advisorUuid.forEach(async function(item, index) {
        tmpArray.push(await database.advisor.data.get(item.resource_uuid));
        if (index == advisorUuid.length - 1) {
          resolve(tmpArray)
        }
      })
    } else {
      resolve()
    }
  })
}

function update(emailUuid, advisorArray) {
  return new Promise(async function(resolve, reject) {
    await clear(emailUuid);
    if (advisorArray.length > 0) {
      // recreate the entries again
      // initialize the array for bulk inserting into the database
      let insertArray = [];
      // add all rows to be inserted to the array
      advisorArray.forEach(function(item) {
        insertArray.push([emailUuid, item, "advisor"])
      })
      database.setup.connection.query({
        sql: "INSERT INTO email_has_resource (email_uuid, resource_uuid, resource) VALUES ?",
        values: [insertArray]
      }, function(error, results, fields) {
        if (error) {
          reject(error)
        } else {
          resolve()
        }
      })
    } else {
      resolve()
    }
  })
}

module.exports = {
  getAdvisor: getAdvisor,
  update: update
}
