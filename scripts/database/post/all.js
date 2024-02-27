import connection from "../setup/connection.js";

function get() {
  return new Promise(function (resolve, reject) {
    connection.query({
      sql: "SELECT * FROM post"
    }, function (error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results.length > 0 ? results : null)
      }
    })
  })
}

function getFeatured() {
  return new Promise(function (resolve, reject) {
    connection.query({
      sql: "SELECT * FROM post WHERE featured=true"
    }, function (error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results.length > 0 ? results : null)
      }
    })
  })
}

export { get, getFeatured };