// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  history: require("../history"),
  setup: require("../setup")
}
const shared = require("../../shared");

function getCustom(memberUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM member WHERE uuid=?",
      values: [memberUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(JSON.stringify(results[0].config.custom))
      }
    })
  })
}

function updateCustom(config, memberUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "UPDATE member SET config=? WHERE uuid=?",
      values: [JSON.stringify(config), memberUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

module.exports = {
  getCustom: getCustom,
  updateCustom: updateCustom
}
