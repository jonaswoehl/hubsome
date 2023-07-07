// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. setup.connection
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as business from "../business/index.js";
import * as division from "../division/index.js";
import * as event from "../event/index.js";
import * as advisorShared from "./shared.js";
import * as field from "../field/index.js";
const database = {
  advisor: {
    shared: advisorShared
  },
  business,
  division,
  event,
  field
}
import * as shared from "../../shared/index.js";
import * as theme from "../../theme/index.js";

function create(genderUuid, title, firstName, lastName, email, businessUuid, divisionUuid, emailUpdate, active, userUuid) {
  return new Promise(async function(resolve, reject) {
    const uuid = shared.uuid.create();
    const themeActive = await theme.active.get();
    const themeConfigInit = themeActive.config.setting?.advisor?.config?.init ?? null;
    connection.query({
      sql: "INSERT INTO advisor (uuid, gender_uuid, title, first_name, last_name, email, business_uuid, division_uuid, email_update, active, config, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      values: [uuid, genderUuid, title, firstName, lastName, email, businessUuid, divisionUuid, emailUpdate, active, JSON.stringify(themeConfigInit), userUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        await database.event.data.create("advisor", uuid, "create");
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
          resolve(results[0])        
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

function update(advisorUuid, genderUuid, title, firstName, lastName, email, businessUuid, divisionUuid, emailUpdate, active, field, userUuid) {
  return new Promise(async function(resolve, reject) {        
    if (field !== null) {
      for (const fieldItem of field) {
          await database.field.shared.updateResourceField("advisor", advisorUuid, fieldItem.uuid, fieldItem.value);
      }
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

export {create, remove, get, getUuid, update, verifyEmail};