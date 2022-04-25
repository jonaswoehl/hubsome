// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  setup: require("../../setup")
}
const shared = require("../../../shared");

function get() {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM setting WHERE kind=? AND type=?",
      values: ["theme", "config"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(JSON.parse(results[0].data))
      }
    })
  })
}

function getInformation() {
  return new Promise(async function(resolve, reject) {
    try {
      let configData = await get();
      resolve(configData.information);
    } catch(error) {
      reject(error);
    }
  })
}

function getSettingCustom() {
  return new Promise(async function(resolve, reject) {
    try {
      let configData = await get();
      resolve(configData.setting.custom);
    } catch(error) {
      reject(error);
    }
  })
}

module.exports = {
  getInformation: getInformation,
  getSettingCustom: getSettingCustom
}
