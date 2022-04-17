/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database.setup.connection
*/
const database = {
  history: require("../history"),
  setup: require("../setup")
}
const shared = require("../../shared");

function create(uuid, code, name, userUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "INSERT INTO role (uuid, code, name, created_by) VALUES (?, ?, ?, ?)",
      values: [uuid, code, name, userUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        await database.history.data.create("role", uuid, "create");
        resolve();
      }
    })
  })
}


/*
returns the information about a given role from the database
usage:
  database.role.data.get([roleUuid])
*/
function get(roleUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM role WHERE uuid=?",
      values: [roleUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0])
      }
    })
  })
}

function getUser(roleUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM user WHERE role_uuid=?",
      values: [roleUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

function getUserCount(roleUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT COUNT(*) FROM user WHERE role_uuid=?",
      values: [roleUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0]["COUNT(*)"])
      }
    })
  })
}

function update(roleUuid, code, name, userUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "UPDATE role SET code=?, name=?, updated_by=? WHERE uuid=?",
      values: [code, name, userUuid, roleUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

module.exports = {
  create: create,
  get: get,
  getUser: getUser,
  getUserCount: getUserCount,
  update: update
}
