/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database.setup.connection
*/
const database = {
  business: require("../business"),
  division: require("../division"),
  history: require("../history"),
  setup: require("../setup")
}
const shared = require("../../shared");


function create(genderUuid, title, firstName, lastName, position, biography, email, phoneMobile, phoneLandline, businessUuid, divisionUuid, emailUpdate, active, userUuid) {
  return new Promise(function(resolve, reject) {
    let uuid = shared.uuid.create();
    database.setup.connection.query({
      sql: "INSERT INTO advisor (uuid, gender_uuid, title, first_name, last_name, position, biography, email, phone_mobile, phone_landline, business_uuid, division_uuid, email_update, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      values: [uuid, genderUuid, title, firstName, lastName, position, biography, email, phoneMobile, phoneLandline, businessUuid, divisionUuid, emailUpdate, active, userUuid]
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
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        let result = results[0];
        if (result.division_uuid !== null) {
          result.division = await database.division.data.get(result.division_uuid)
        }
        if (result.busines_uuid !== null) {
          result.business = await database.business.data.get(result.business_uuid)
        }
        resolve(result)
      }
    })
  })
}

function update(advisorUuid, genderUuid, title, firstName, lastName, position, biography, email, phoneMobile, phoneLandline, businessUuid, divisionUuid, emailUpdate, active, userUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "UPDATE advisor SET gender_uuid=?, title=?, first_name=?, last_name=?, position=?, biography=?, email=?, phone_mobile=?, phone_landline=?, business_uuid=?, division_uuid=?, email_update=?, active=?, updated_by=? WHERE uuid=?",
      values: [genderUuid, title, firstName, lastName, position, biography, email, phoneMobile, phoneLandline, businessUuid, divisionUuid, emailUpdate, active, userUuid, advisorUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function verifyEmail(email) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM advisor WHERE email=? LIMIT 1",
      values: [email]
    }, function(error, results, fields) {
      if (error) {
        reject(error);
      } else {
        // check the result of the query and return if the email address was valid
        if (typeof results !== "undefined" && results.length > 0) {
          // return true if the results array size is at least one (it can be just one since the email is a unique key)
          resolve(true);
        } else {
          // return false if no matching email adress was found
          resolve(false);
        }
      }
    })
  })
}

module.exports = {
  create: create,
  remove: remove,
  get: get,
  update: update,
  verifyEmail: verifyEmail
}
