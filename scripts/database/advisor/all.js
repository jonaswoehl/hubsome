// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. connection
// --------------------------------------------------
import connection from "../setup/connection.js";

function get() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM advisor"
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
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

export {get, getByDivision};