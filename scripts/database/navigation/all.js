// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  navigation: {
    data: require("./data")
  },
  setup: require("../setup")
}
const shared = require("../../shared");

function get() {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM navigation"
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

function getByResourceGroup(resourceGroup) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM navigation WHERE resource_group=?",
      values: [resourceGroup]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          await Promise.all(results.map(async function(resultItem) {
            if (resultItem.section !== null) {
              resultItem.section = JSON.parse(resultItem.section);
              if (resultItem.section.length > 0) {
                await Promise.all(resultItem.section.map(async function(sectionItem) {
                  sectionItem = await database.navigation.data.extendSection(sectionItem);
                }))
              }
            }
          }))
          resolve(results)
        } else {
          resolve()
        }
      }
    })
  })
}

module.exports = {
  get: get,
  getByResourceGroup: getByResourceGroup
}
