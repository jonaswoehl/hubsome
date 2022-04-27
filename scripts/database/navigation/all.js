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
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          results.forEach(function(resultItem, resultIndex) {
            if (resultItem.section !== null) {
              resultItem.section = JSON.parse(resultItem.section);
              if (resultItem.section.length > 0) {
                resultItem.section.forEach(async function(sectionItem, sectionIndex) {
                  sectionItem = await database.navigation.data.extendSection(sectionItem);
                })
              }
            }
            if (resultIndex == results.length - 1) {
              resolve(results)
            }
          })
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
