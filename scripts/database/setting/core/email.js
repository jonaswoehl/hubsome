import connection from "../../setup/connection.js";

function get() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM setting WHERE kind=? AND type=?",
      values: ["core", "email"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        try {
          results[0].data = JSON.parse(results[0].data)
        } catch(error) {
          reject(error)
        }
        resolve(results[0].data)
      }
    })
  })
}

export {get};
