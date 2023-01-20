/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database
*/
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import * as memberShared from "./shared.js";
const database = {
  member: {
    shared: memberShared
  }
}

import { defaultColumn } from "./shared.js";

/*
get an array of all registered members
Usage:
  database.member.all.get();
*/
function get() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM member"
    }, async function(error, results, fields) {
      if (error) {
        reject(error);
      } else {
        if (results.length > 0) {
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
      sql: "SELECT * FROM member WHERE active=?",
      values: [true]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          resolve(results)
        } else {
          resolve(null)
        }
      }
    })
  })
}

function getByBusiness(businessUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM member WHERE business_uuid=?",
      values: [businessUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

export {get, getActive, getByBusiness};