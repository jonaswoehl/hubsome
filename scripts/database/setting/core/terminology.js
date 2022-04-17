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
      values: ["core", "terminology"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        let terminology = JSON.parse(results[0].data);
        resolve(terminology);
      }
    })
  })
}

function updateResource(resourceData) {
  return new Promise(async function(resolve, reject) {
    try {
      let terminologyData = await get();
      terminologyData.resource = resourceData;
      await update(terminologyData);
      resolve()
    } catch(error) {
      reject(error)
    }
  })
}

function update(data) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "UPDATE setting SET data=? WHERE kind=? AND type=?",
      values: [JSON.stringify(data), "core", "terminology"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

module.exports = {
  get: get,
  updateResource: updateResource
}
