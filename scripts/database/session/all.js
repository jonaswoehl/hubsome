// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const path = require("path");
const database = {
  business: require("../business"),
  member: require("../member"),
  user: require("../user"),
  setup: require("../setup")
}
const shared = require("../../shared");

function get() {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM session"
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

function getResource(resource) {
  return new Promise(async function(resolve, reject) {
    try {
      // get all registered sessions
      let sessionAll = await get();
      let resourceArray = [];
      if (sessionAll.length > 0) {
        await Promise.all(sessionAll.map(async function(sessionItem) {
          sessionItem.data = JSON.parse(sessionItem.data);
          if (resource in sessionItem.data) {
            let resourceData = await database[resource].data.get(sessionItem.data[resource].uuid);
            if ("business_uuid" in resourceData && resourceData.business_uuid !== null) {
              resourceData.business = await database.business.data.get(sessionItem.data[resource].business_uuid);
            }
            resourceData.session = sessionItem;
            resourceArray.push(resourceData)
          }
        }))
        resolve(resourceArray)
      } else {
        resolve()
      }
    } catch(error) {
      reject(error)
    }
  })
}

module.exports = {
  get: get,
  getResource: getResource
}
