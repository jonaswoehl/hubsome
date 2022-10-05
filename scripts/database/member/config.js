// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

class Init {
  constructor() {
    this.email = {
      update: {
        all: true,
        inquiry: true,
        share: true
      }
    }
    this.custom = {};
  }
}

/**
 * 
 * @param {Object} config 
 * @returns a boolean indicating wether the current config is valid or is not
 */
function validateConfig(config) {
  try {
    const configBlueprint = new Init();
    for (let key in configBlueprint) {
      if (key !== "custom") {
        if (key in config === false) {
          throw "main key not found"
        }
        checkLevel(config[key], configBlueprint[key])
        function checkLevel(originalLevelToCheck, bluePrintLevelToCheck) {
          if (typeof originalLevelToCheck === "object") {
            for (let keyBlueprint in bluePrintLevelToCheck) {
              if (keyBlueprint in originalLevelToCheck == false) {
                throw "missing key"
              }
              checkLevel(originalLevelToCheck[keyBlueprint], bluePrintLevelToCheck[keyBlueprint])
            }
          } else {
            return
          }
        }  
      }
    }  
    return true
  } catch(error) {
    return false
  }
}

function repair(memberUuid) {
  return new Promise(async function(resolve, reject) {
    try {
      const configInit = new Init();
      await update(memberUuid, configInit);
      resolve()
    } catch(error) {
      reject(error)
    }
  })
}

function get(memberUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM member WHERE uuid=?",
      values: [memberUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        const config = JSON.parse(results[0].config);
        if (validateConfig(config)) {
          resolve(config)
        } else {
          await repair(memberUuid);
          resolve(new Init())
        }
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

function update(memberUuid, configUpdated) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "UPDATE member SET config=? WHERE uuid=?",
      values: [JSON.stringify(configUpdated), memberUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

export {Init, get, getCustom, update, updateCustom};