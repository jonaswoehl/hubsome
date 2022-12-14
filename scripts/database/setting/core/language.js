// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../../setup/connection.js";
import * as country from "../../country/index.js";
const database = {
  country: country
}
import * as shared from "../../../shared/index.js";

const methodSupported = ["parameter", "query", "session"];

class Init {
  constructor(uuidLanguageDefault) {
    this.available = [uuidLanguageDefault];
    this.method = "parameter";
  }
}

function get() {
  return new Promise(function(resolve, reject) {
    connection.query({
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
      const languageData = await get();
      const countryUuid = languageData.available;
      const tmpArray = [];
      if (countryUuid.length > 0) {
        await Promise.all(countryUuid.map(async function(countryUuidItem) {
          tmpArray.push(await database.country.data.get(countryUuidItem))
        }))
      }
      resolve(tmpArray);
    } catch(error) {
      reject(error)
    }
  })
}

function update(languageData) {
  return new Promise(function(resolve, reject) {
    connection.query({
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

export {Init, get, getAvailable, updateAvailable};