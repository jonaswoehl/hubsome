// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. setup.connection
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as business from "../business/index.js";
import * as division from "../division/index.js";
import * as history from "../history/index.js";
import * as advisorShared from "./shared.js";
const database = {
  advisor: {
    shared: advisorShared
  },
  business: business,
  division: division,
  history: history
}
import * as shared from "../../shared/index.js";

function create(genderUuid, title, firstName, lastName, email, businessUuid, divisionUuid, emailUpdate, active, userUuid) {
  return new Promise(function(resolve, reject) {
    const uuid = shared.uuid.create();
    connection.query({
      sql: "INSERT INTO advisor (uuid, gender_uuid, title, first_name, last_name, email, business_uuid, division_uuid, email_update, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      values: [uuid, genderUuid, title, firstName, lastName, email, businessUuid, divisionUuid, emailUpdate, active, userUuid]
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
    connection.query({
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
    connection.query({
      sql: "SELECT * FROM advisor WHERE uuid=?",
      values: [advisorUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          const result = results[0];
          if (result.division_uuid) {
            result.division = await database.division.data.get(result.division_uuid)
          }
          if (result.busines_uuid) {
            result.business = await database.business.data.get(result.business_uuid)
          }
          await database.advisor.shared.extend(result);
          resolve(result)          
        } else {
          resolve(null)
        }
      }
    })
  })
}

function getUuid(advisorEmail) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT uuid FROM advisor WHERE email=?",
      values: [advisorEmail]
    }, function(error, results, fields) {
      if (error) {
        reject(error);
      } else {
        resolve(results[0].uuid);
      }
    })
  })
}

function update(advisorUuid, genderUuid, title, firstName, lastName, email, businessUuid, divisionUuid, emailUpdate, active, property, userUuid) {
  return new Promise(async function(resolve, reject) {
    if (property !== null) {
      await updateProperty(advisorUuid, property)
    }
    connection.query({
      sql: "UPDATE advisor SET gender_uuid=?, title=?, first_name=?, last_name=?, email=?, business_uuid=?, division_uuid=?, email_update=?, active=?, updated_by=? WHERE uuid=?",
      values: [genderUuid, title, firstName, lastName, email, businessUuid, divisionUuid, emailUpdate, active, userUuid, advisorUuid]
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
    connection.query({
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

function updateProperty(uuid, property) {
  return new Promise(async function(resolve, reject) {
    let sqlQuery = "UPDATE advisor SET";
    let values = [];
    property.forEach(function(propertyItem, index) {
      if (index !== 0) {
        sqlQuery += ","
      }
      sqlQuery += ` ${propertyItem.code}=?`;
      values.push(propertyItem.value)
    })
    sqlQuery += " WHERE uuid=?";
    values.push(uuid);
    connection.query({
      sql: sqlQuery,
      values: values
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

export {create, remove, get, getUuid, update, updateProperty, verifyEmail};