// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. connection
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as advisorShared from "./shared.js";
import { defaultColumn } from "./shared.js";
const database = {
  advisor: {
    shared: advisorShared
  }
}

function get() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM advisor"
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          await Promise.all(results.map(async function(item) {
            await database.advisor.shared.extend(item)
          }));
          resolve(results)
        } else {
          resolve(null)
        }
      }
    })
  })
}

function getActive() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM advisor WHERE active=?",
      values: [true]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          await Promise.all(results.map(async function(item) {
            await database.advisor.shared.extend(item)
          }))
        }
        resolve(results)
      }
    })
  })
}

function getByDivision(divisionCode) {
  return new Promise(async function(resolve, reject) {
    let divisionUuid = await division.data.getByCode(divisionCode);
    connection.query({
      sql: "SELECT * FROM advisor WHERE division_uuid=?",
      values: [divisionUuid.uuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

// --------------------
// shared function that resolves all columns in the "article" table
// --------------------
function getColumns() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SHOW COLUMNS FROM ??",
      values: ["advisor"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

export {get, getActive, getByDivision};