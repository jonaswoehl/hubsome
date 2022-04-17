// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  setup: require("../../setup")
}
const shared = require("../../../shared");

function getSize() {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM setting WHERE kind=? AND type=?",
      values: ["theme", "image"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        let imageSetting = JSON.parse(results[0].data);
        resolve(imageSetting.size);
      }
    })
  })
}

module.exports = {
  getSize: getSize
}
