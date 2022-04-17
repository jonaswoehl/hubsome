// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  advisor: require("../advisor"),
  setup: require("../setup")
}
const shared = require("../../shared");

function clear(fileUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "DELETE FROM file_has_resource WHERE file_uuid=? AND resource=?",
      values: [fileUuid, "advisor"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function getAdvisor(fileUuid) {
  return new Promise(async function(resolve, reject) {
    function getAdvisorUuid(fileUuid) {
      return new Promise(function(resolve, reject) {
        database.setup.connection.query({
          sql: "SELECT * FROM file_has_resource WHERE file_uuid=? AND resource=?",
          values: [fileUuid, "advisor"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let advisorUuid = await getAdvisorUuid(fileUuid);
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

function update(fileUuid, advisorArray) {
  return new Promise(async function(resolve, reject) {
    await clear(fileUuid);
    shared.debug("advisorArray", advisorArray)
    if (advisorArray.length > 0) {
      // recreate the entries again
      // initialize the array for bulk inserting into the database
      let insertArray = [];
      // add all rows to be inserted to the array
      advisorArray.forEach(function(item) {
        insertArray.push([fileUuid, item, "advisor"])
      })
      database.setup.connection.query({
        sql: "INSERT INTO file_has_resource (file_uuid, resource_uuid, resource) VALUES ?",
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
