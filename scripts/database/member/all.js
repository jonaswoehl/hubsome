/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database
*/
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/*
get an array of all registered members
Usage:
  database.member.all.get();
*/
function get() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM member"
    }, function(error, results, fields) {
      if (error) {
        reject(error);
      } else {
        resolve(results);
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

export {get, getByBusiness};