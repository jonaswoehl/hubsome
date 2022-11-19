/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database
*/
import connection from "../setup/connection.js";
import * as history from "../history/index.js";
import * as memberShared from "./shared.js";
const database = {
  member: {
    shared: memberShared
  },
  history: history
}
import * as shared from "../../shared/index.js";
import {Init as ConfigInit} from "./config.js";


/*
creates a member record
Usage:
  member.data.create()
*/
function create(businessUuid, genderUuid, firstName, lastName, email, active, createdBy) {
  return new Promise(function(resolve, reject) {
    let uuid = shared.uuid.create();
    connection.query({
      sql: "INSERT INTO member (uuid, business_uuid, gender_uuid, first_name, last_name, email, config, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      values: [uuid, businessUuid, genderUuid, firstName, lastName, email, JSON.stringify(new ConfigInit()), active, createdBy]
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
  member.data.get([member_uuid])
*/
function get(memberUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM member WHERE uuid=?",
      values: [memberUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          results[0].config = JSON.parse(results[0].config);
          await database.member.shared.extend(results[0]);
          // since the uuid is unique, there can only be one result, which is why the first object of the array is returned
          resolve(results[0])
        } else {
          resolve(null)
        }
      }
    })
  })
}

/*
gets the uuid of a member by its email email address
Usage:
  member.data.getUuid([member_email])
*/
function getUuid(memberEmail) {
  return new Promise(function(resolve, reject) {
    connection.query({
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
    connection.query({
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
function update(memberUuid, genderUuid, firstName, lastName, email, businessUuid, active, property, userUuid) {
  return new Promise(async function(resolve, reject) {
    try {
      await updateProperty(memberUuid, property);      
    } catch(error) {};
    connection.query({
      sql: "UPDATE member SET gender_uuid=?, first_name=?, last_name=?, email=?, business_uuid=?, active=?, updated_by=? WHERE uuid=?",
      values: [genderUuid, firstName, lastName, email, businessUuid, active, userUuid, memberUuid]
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
    connection.query({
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

function updateProperty(uuid, property) {
  return new Promise(async function(resolve, reject) {
    try {
      if (property === undefined || property === null || property.length === 0) {
        throw "invalid property input"
      }
      let sqlQuery = "UPDATE member SET";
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
    } catch(error) {
      reject(error)
    }
  })
}

export {create, get, getUuid, remove, update, updateProperty, verifyEmail};