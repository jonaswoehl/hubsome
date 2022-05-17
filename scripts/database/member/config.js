// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  history: require("../history"),
  setup: require("../setup")
}
const shared = require("../../shared");

function get(memberUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM member WHERE uuid=?",
      values: [memberUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(JSON.parse(results[0].config))
      }
    })
  })
}

function getCustom(memberUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM member WHERE uuid=?",
      values: [memberUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        let config = JSON.parse(results[0].config);
        if ("custom" in config) {
          resolve(config.custom)
        } else {
          resolve()
        }
      }
    })
  })
}

function updateCustom(configCustom, memberUuid) {
  return new Promise(async function(resolve, reject) {
    let config = await get(memberUuid);
    config.custom = configCustom;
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
  get: get,
  getCustom: getCustom,
  updateCustom: updateCustom
}
