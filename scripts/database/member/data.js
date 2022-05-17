/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database.setup.connection
*/
const database = {
  history: require("../history"),
  setup: require("../setup")
}
const shared = require("../../shared");


/*
creates a member record
Usage:
  database.member.data.create()
*/
function create(businessUuid, genderUuid, firstName, lastName, email, emailUpdate, membershipUuid, active, createdBy) {
  return new Promise(function(resolve, reject) {
    let uuid = shared.uuid.create();
    database.setup.connection.query({
      sql: "INSERT INTO member (uuid, business_uuid, gender_uuid, first_name, last_name, email, email_update, membership_uuid, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      values: [uuid, businessUuid, genderUuid, firstName, lastName, email, emailUpdate, membershipUuid, active, createdBy]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        await database.history.data.create("member", uuid, "create");
        resolve()
      }
    })
  })
}

/*
gets all data from a members record
Usage:
  database.member.data.get([member_uuid])
*/
function get(memberUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM member WHERE uuid=?",
      values: [memberUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        results[0].config = JSON.parse(results[0].config);
        // since the uuid is unique, there can only be one result, which is why the first object of the array is returned
        resolve(results[0])
      }
    })
  })
}

/*
gets the uuid of a member by its email email address
Usage:
  database.member.data.getUuid([member_email])
*/
function getUuid(memberEmail) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT uuid FROM member WHERE email=?",
      values: [memberEmail]
    }, function(error, results, fields) {
      if (error) {
        reject(error);
      } else {
        resolve(results[0].uuid);
      }
    })
  })
}

function remove(memberUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "DELETE FROM member WHERE uuid=?",
      values: [memberUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

/*



*/
function update(memberUuid, genderUuid, firstName, lastName, email, businessUuid, membershipUuid, active, emailUpdate, userUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "UPDATE member SET gender_uuid=?, first_name=?, last_name=?, email=?, business_uuid=?, membership_uuid=?, email_update=?, active=?, updated_by=? WHERE uuid=?",
      values: [genderUuid, firstName, lastName, email, businessUuid, membershipUuid, emailUpdate, active, userUuid, memberUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve();
      }
    })
  })
}

function verifyEmail(email) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM member WHERE email=? LIMIT 1",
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
  get: get,
  getUuid: getUuid,
  remove: remove,
  update: update,
  verifyEmail: verifyEmail
}
