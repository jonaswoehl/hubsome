/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. database.setup.connection
*/
const database = {
  division: require("../division"),
  setup: require("../setup")
}
const shared = require("../../shared");


function get() {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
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
    let divisionUuid = await database.division.data.getByCode(divisionCode);
    database.setup.connection.query({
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

module.exports = {
  get: get,
  getByDivision: getByDivision
}
