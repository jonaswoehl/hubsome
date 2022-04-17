// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  country: require("../../country"),
  setup: require("../../setup")
}
const shared = require("../../../shared");

function get() {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM setting WHERE kind=? AND type=?",
      values: ["core", "language"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(JSON.parse(results[0].data))
      }
    })
  })
}

function getAvailable() {
  return new Promise(async function(resolve, reject) {
    try {
      let languageData = await get();
      let countryUuid = languageData.available;
      if (countryUuid.length > 0) {
        let tmpArray = [];
        countryUuid.forEach(async function(countryUuidItem, countryUuidIndex) {
          tmpArray.push(await database.country.data.get(countryUuidItem));
          if (countryUuidIndex == countryUuid.length - 1) {
            resolve(tmpArray);
          }
        })
      } else {
        resolve(null);
      }
    } catch(error) {
      reject(error)
    }
  })
}

function update(languageData) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "UPDATE setting SET data=? WHERE kind=? AND type=?",
      values: [JSON.stringify(languageData), "core", "language"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function updateAvailable(availableData) {
  return new Promise(async function(resolve, reject) {
    try {
      let languageData = await get();
      languageData.available = availableData;
      await update(languageData);
      resolve();
    } catch(error) {
      reject(error)
    }
  })
}

module.exports = {
  get: get,
  getAvailable: getAvailable,
  updateAvailable: updateAvailable
}
