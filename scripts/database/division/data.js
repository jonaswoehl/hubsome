/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database.setup.connection
*/
const database = {
  history: require("../history"),
  setup: require("../setup")
}
const shared = require("../../shared");

function create(code, name, userUuid) {
  return new Promise(function(resolve, reject) {
    let uuid = shared.uuid.create();
    database.setup.connection.query({
      sql: "INSERT INTO division (uuid, code, name, created_by) VALUES (?, ?, ?, ?)",
      values: [uuid, code, name, userUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        await database.history.data.create("division", uuid, "create");
        resolve()
      }
    })
  })
}

function get(divisionUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM division WHERE uuid=?",
      values: [divisionUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0])
      }
    })
  })
}

function getAdvisor(divisionUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM advisor WHERE division_uuid=?",
      values: [divisionUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

function getAdvisorCount(divisionUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT COUNT(*) FROM advisor WHERE division_uuid=?",
      values: [divisionUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0]["COUNT(*)"])
      }
    })
  })
}

function getByCode(divisionCode) {
  return new Promise (function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM division WHERE code=?",
      values: [divisionCode]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0])
      }
    })
  })
}

function update(divisionUuid, code, name, userUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "UPDATE division SET code=?, name=?, updated_by=? WHERE uuid=?",
      values: [code, name, userUuid, divisionUuid]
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
  getAdvisor: getAdvisor,
  getAdvisorCount: getAdvisorCount,
  getByCode: getByCode,
  update: update
}
