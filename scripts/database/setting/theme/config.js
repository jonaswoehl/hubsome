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
        try {
          resolve(JSON.parse(results[0].data))
        } catch(error) {
          reject(error)
        }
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

function compileSettingCustom() {
  return new Promise(async function(resolve, reject) {
    try {
      // get all theme config data
      let configData = await get();
      if ("setting" in configData && "custom" in configData.setting) {
        // initialize the object that will hold a flat reference to all custom theme settings
        let settingData = {};
        // iterate over the categories
        configData.setting.custom.forEach(function(categoryItem, categoryIndex) {
          // iterate over the setting items inside the category item
          categoryItem.content.forEach(function(settingItem, settingIndex) {
            let value;
            if (value in settingItem) {
              value = settingItem.value
            } else {
              value = null
            }
            settingData[settingItem.id] = settingItem.value;
          })
          if (categoryIndex == configData.setting.custom.length - 1) {
            // resolve when all categories and setting items where processed
            resolve(settingData);
          }
        })
      } else {
        resolve(settingData)
      }
    } catch(error) {
      resolve({})
    }
  })
}

function getSettingCustom() {
  return new Promise(async function(resolve, reject) {
    try {
      // get all theme config data
      let configData = await get();
      resolve(configData.setting.custom);
    } catch(error) {
      reject(error)
    }
  })
}

function update(configData, userUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "UPDATE setting SET data=?, updated_by=? WHERE kind=? AND type=?",
      values: [JSON.stringify(configData), userUuid, "theme", "config"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function updateSettingCustom(categoryId, settingData, userUuid) {
  return new Promise(async function(resolve, reject) {
    try {
      // get the current config
      let configData = await get();
      // find the index of the category inside config.setting.custom = []
      let indexCategory = configData.setting.custom.findIndex(function(item) {
        return item.id == categoryId
      });
      // iterate over all setting items in this category that are provided from the backend
      settingData.forEach(async function(settingItem, settingIndex) {
        // find the index of setting item inside config.setting.custom[index].content = []
        let indexSetting = configData.setting.custom[indexCategory].content.findIndex(function(item) {
          return item.id == settingItem.id
        });
        // if the index was not found (e.g. manipulated inside the dom), reject
        if (indexSetting == -1) {
          throw "setting index not found"
        };
        // update the settings value
        configData.setting.custom[indexCategory].content[indexSetting].value = settingItem.value;
        if (settingIndex == settingData.length - 1) {
          // if all items where processed, write the updated config to the database
          await update(configData, userUuid);
          resolve();
        }
      })
    } catch(error) {
      reject(error)
    }
  })
}

module.exports = {
  compileSettingCustom: compileSettingCustom,
  getInformation: getInformation,
  getSettingCustom: getSettingCustom,
  updateSettingCustom: updateSettingCustom
}
