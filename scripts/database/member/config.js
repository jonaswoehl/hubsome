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

function get(memberUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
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
    connection.query({
      sql: "SELECT * FROM member WHERE uuid=?",
      values: [memberUuid]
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

function updateCustom(configCustom, memberUuid) {
  return new Promise(async function(resolve, reject) {
    let config = await get(memberUuid);
    if (config == null) {
      config = new Init();
    }
    config.custom = configCustom;
    connection.query({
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

export {Init, get, getCustom, updateCustom};