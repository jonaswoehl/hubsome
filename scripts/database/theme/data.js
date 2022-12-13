// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";


function create(data) {
    return new Promise(function(resolve, reject) {
        let uuid;
        if ("uuid" in data) {
            uuid = data.uuid
        } else {
            uuid = shared.uuid.create()
        }
        connection.query({
            sql: "INSERT INTO theme (uuid, file_uuid, name, version, description, author, license, config, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, data.file_uuid, data.name, data.version, data.description, data.author, data.license, JSON.stringify(data.config), data.active, data.user_uuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getActive() {
    return new Promise(function(resolve, reject) {
      connection.query({
        sql: "SELECT * FROM theme WHERE active=?",
        values: [true]
      }, function(error, results, fields) {
        if (error) {
          reject(error)
        } else {
          if (results.length > 0) {
            resolve(results[0])
          } else {
            resolve(null)
          }
        }
      })
    })
}

function getDefault() {
    return new Promise(function(resolve, reject) {
        connection.query({
          sql: "SELECT * FROM theme WHERE default=?",
          values: [true]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            if (results.length > 0) {
              resolve(results[0])
            } else {
              resolve(null)
            }
          }
        })
      })
}

function getConfig(themeUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM theme WHERE uuid=?",
            values: [themeUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(JSON.parse(results[0].config))
            }
        })
    })
}

function getConfigCustom(themeUuid) {
    return new Promise(async function(resolve, reject) {
      try {
        // get all theme config data
        const configData = await getConfig(themeUuid);
        if ("custom" in configData) {
          // initialize the object that will hold a flat reference to all custom theme settings
          const settingData = {};
          // iterate over the categories
          configData.custom.forEach(function(categoryItem) {
            // iterate over the setting items inside the category item
            categoryItem.content.forEach(function(settingItem) {
              let value = null;
              if ("value" in settingItem) {
                value = settingItem.value
              }
              settingData[settingItem.id] = value;
            })
          })
          // resolve when all categories and setting items where processed
          resolve(settingData);
        } else {
          resolve(null)
        }
      } catch(error) {
        resolve(null)
      }
    })
  }

function updateConfig(data) {
    return new Promise(async function(resolve, reject) {
        connection.query({
            sql: "UPDATE theme SET config=?, updated_by=? WHERE uuid=?",
            values: [JSON.stringify(data.config), data.user_uuid, data.theme_uuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function updateConfigCustom(data) {
    return new Promise(async function(resolve, reject) {
      try {
        // get the current config
        let configData = await getConfig(data.theme_uuid);
        // find the index of the category inside config.setting.custom = []
        let indexCategory = configData.custom.findIndex(function(item) {
          return item.id == data.category_id
        });
        // iterate over all setting items in this category that are provided from the backend
        data.setting.forEach(function(settingItem) {
          // find the index of setting item inside config.setting.custom[index].content = []
          let indexSetting = configData.custom[indexCategory].content.findIndex(function(item) {
            return item.id == settingItem.id
          });
          // if the index was not found (e.g. manipulated inside the dom), reject
          if (indexSetting == -1) {
            throw "setting index not found"
          };
          // update the settings value
          configData.custom[indexCategory].content[indexSetting].value = settingItem.value;
        })
        // if all items where processed, write the updated config to the database
        await updateConfig({
            config: configData,
            user_uuid: data.user_uuid,
            theme_uuid: data.theme_uuid
        });
        resolve();
      } catch(error) {
        reject(error)
      }
    })
  }

function setActive(themeUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE theme SET active=? WHERE uuid=?",
            values: [true, themeUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {create, getActive, getDefault, getConfigCustom, updateConfigCustom, setActive};