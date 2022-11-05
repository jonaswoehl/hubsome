/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database
*/
import connection from "../setup/connection.js";
import * as history from "../history/index.js";
import * as gender from "../gender/index.js";
import { get as userConfigGet } from "./config.js";
const database = {
  gender: gender,
  history: history
}
import * as shared from "../../shared/index.js";
import { Init as ConfigInit } from "./config.js";

/*
creates a new user record in the database
usage:
  user.data.create([data])
*/
function create(genderUuid, firstName, lastName, email, businessUuid, roleUuid, emailUpdate, active, userUuid) {
  return new Promise(function(resolve, reject) {
    let uuid = shared.uuid.create();
    connection.query({
      sql: "INSERT INTO user (uuid, gender_uuid, first_name, last_name, email, busines_uuid, role_uuid, email_update, active, config, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      values: [uuid, genderUuid, firstName, lastName, email, businessUuid, roleUuid, emailUpdate, active, JSON.stringify(new ConfigInit), userUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        await database.history.data.create("user", uuid, "create");
        resolve();
      }
    })
  })
}

/*
gets all data from a user record
Usage:
  user.data.get([user_uuid])
*/
function get(userUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM user WHERE uuid=?",
      values: [userUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results[0].gender_uuid !== null) {
          results[0].gender = await database.gender.data.get(results[0].gender_uuid)
        }
        results[0].config = await userConfigGet(userUuid)
        // since the uuid is unique, there can only be one result, which is why the first object of the array is returned
        resolve(results[0])
      }
    })
  })
}

/*
gets the uuid of a user by its email email address
Usage:
  user.data.getUuid([user_email])
*/
function getUuid(userEmail) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT uuid FROM user WHERE email=?",
      values: [userEmail]
    }, function(error, results, fields) {
      if (error) {
        reject(error);
      } else {
        if (results.length > 0) {
          resolve(results[0].uuid)
        } else {
          resolve(null)
        }
      }
    })
  })
}

function remove(userUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "DELETE FROM user WHERE uuid=?",
      values: [userUuid]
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
updates the user data by a given user uuid
usage:
  user.data.update([data])
*/
function update(userEditUuid, genderUuid, firstName, lastName, email, businesUuid, roleUuid, emailUpdate, active, userUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "UPDATE user SET gender_uuid=?, first_name=?, last_name=?, email=?, business_uuid=?, role_uuid=?, email_update=?, active=?, updated_by=? WHERE uuid=?",
      values: [genderUuid, firstName, lastName, email, businesUuid, roleUuid, emailUpdate, active, userUuid, userEditUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function verifyEmail(userEmail) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM user WHERE email=? LIMIT 1",
      values: [userEmail]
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

export {create, get, getUuid, remove, update, verifyEmail}