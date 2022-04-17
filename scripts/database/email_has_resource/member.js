// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  member: require("../member"),
  setup: require("../setup")
}
const shared = require("../../shared");

function clear(emailUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "DELETE FROM email_has_resource WHERE email_uuid=? AND resource=?",
      values: [emailUuid, "member"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function getMember(emailUuid) {
  return new Promise(async function(resolve, reject) {
    function getMemberUuid(emailUuid) {
      return new Promise(function(resolve, reject) {
        database.setup.connection.query({
          sql: "SELECT * FROM email_has_resource WHERE email_uuid=? AND resource=?",
          values: [emailUuid, "member"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let memberUuid = await getMemberUuid(emailUuid);
    let tmpArray = [];
    if (memberUuid.length > 0) {
      memberUuid.forEach(async function(item, index) {
        tmpArray.push(await database.member.data.get(item.resource_uuid));
        if (index == memberUuid.length - 1) {
          resolve(tmpArray)
        }
      })
    } else {
      resolve()
    }
  })
}

function update(emailUuid, memberArray) {
  return new Promise(async function(resolve, reject) {
    await clear(emailUuid);
    if (memberArray.length > 0) {
      // recreate the entries again
      // initialize the array for bulk inserting into the database
      let insertArray = [];
      // add all rows to be inserted to the array
      memberArray.forEach(function(item) {
        insertArray.push([emailUuid, item, "member"])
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
  getMember: getMember,
  update: update
}
