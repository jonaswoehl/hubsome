// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  role: require("../role"),
  setup: require("../setup")
}
const shared = require("../../shared");

function clear(emailUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "DELETE FROM email_has_resource WHERE email_uuid=? AND resource=?",
      values: [emailUuid, "role"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function getRole(emailUuid) {
  return new Promise(async function(resolve, reject) {
    function getRoleUuid(emailUuid) {
      return new Promise(function(resolve, reject) {
        database.setup.connection.query({
          sql: "SELECT * FROM email_has_resource WHERE email_uuid=? AND resource=?",
          values: [emailUuid, "role"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let roleUuid = await getRoleUuid(emailUuid);
    let tmpArray = [];
    if (roleUuid.length > 0) {
      roleUuid.forEach(async function(item, index) {
        tmpArray.push(await database.role.data.get(item.resource_uuid))
        if (index == roleUuid.length - 1) {
          resolve(tmpArray)
        }
      })
    } else {
      resolve()
    }
  })
}

function update(emailUuid, roleArray) {
  return new Promise(async function(resolve, reject) {
    await clear(emailUuid);
    if (roleArray.length > 0) {
      // recreate the entries again
      // initialize the array for bulk inserting into the database
      let insertArray = [];
      // add all rows to be inserted to the array
      roleArray.forEach(function(item) {
        insertArray.push([emailUuid, item, "role"])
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
  getRole: getRole,
  update: update
}
