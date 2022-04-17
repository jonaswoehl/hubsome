/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database.setup.connection
*/
const database = {
  history: require("../history"),
  setup: require("../setup")
}
const shared = require("../../shared");


function create(genderUuid, firstName, lastName, email, phoneMobile, phoneLandline, businessUuid, divisionUuid, emailUpdate, active, userUuid) {
  return new Promise(function(resolve, reject) {
    let uuid = shared.uuid.create();
    database.setup.connection.query({
      sql: "INSERT INTO advisor (uuid, gender_uuid, first_name, last_name, email, phone_mobile, phone_landline, business_uuid, division_uuid, email_update, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      values: [uuid, genderUuid, firstName, lastName, email, phoneMobile, phoneLandline, businessUuid, divisionUuid, emailUpdate, active, userUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        await database.history.data.create("advisor", uuid, "create");
        resolve()
      }
    })
  })
}

function remove(advisorUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "DELETE FROM advisor WHERE uuid=?",
      values: [advisorUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

function get(advisorUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM advisor WHERE uuid=?",
      values: [advisorUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0])
      }
    })
  })
}

function update(advisorUuid, genderUuid, firstName, lastName, email, phoneMobile, phoneLandline, businessUuid, divisionUuid, emailUpdate, active, userUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "UPDATE advisor SET gender_uuid=?, first_name=?, last_name=?, email=?, phone_mobile=?, phone_landline=?, business_uuid=?, division_uuid=?, email_update=?, active=?, updated_by=? WHERE uuid=?",
      values: [genderUuid, firstName, lastName, email, phoneMobile, phoneLandline, businessUuid, divisionUuid, emailUpdate, active, userUuid, advisorUuid]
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
  remove: remove,
  get: get,
  update: update
}
