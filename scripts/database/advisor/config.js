// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

class Init {
  constructor() {
    this.custom = {}
  }
}

function get(advisorUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM advisor WHERE uuid=?",
      values: [advisorUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(JSON.parse(results[0].config))
      }
    })
  })
}

function getCustom(advisorUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM advisor WHERE uuid=?",
      values: [advisorUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        let result = null;
        if (results[0].config !== null) {
          let config = JSON.parse(results[0].config);
          if ("custom" in config) {
            result = config.custom
          }
        }
        resolve(result)
      }
    })
  })
}

function updateCustom(configCustom, advisorUuid) {
  return new Promise(async function(resolve, reject) {
    let config = await get(advisorUuid);
    if (config == null) {
      config = new Init();
    }
    config.custom = configCustom;
    connection.query({
      sql: "UPDATE advisor SET config=? WHERE uuid=?",
      values: [JSON.stringify(config), advisorUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

export {Init, get, getCustom, updateCustom};