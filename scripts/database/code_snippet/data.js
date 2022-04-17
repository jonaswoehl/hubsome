// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  setup: require("../setup")
}
const shared = require("../../shared");

function create(code, name, description, html, css, js, active, userUuid) {
  return new Promise(function(resolve, reject) {
    let uuid = shared.uuid.create();
    database.setup.connection.query({
      sql: "INSERT INTO code_snippet (uuid, code, name, description, html, css, js, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      values: [uuid, code, name, description, html, css, js, active, userUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function get(codeSnippetUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM code_snippet WHERE uuid=?",
      values: [codeSnippetUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0])
      }
    })
  })
}

function update(codeSnippetUuid, code, name, description, html, css, js, active, userUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "UPDATE code_snippet SET code=?, name=?, description=?, html=?, css=?, js=?, active=?, updated_by=? WHERE uuid=?",
      values: [code, name, description, html, css, js, active, userUuid, codeSnippetUuid]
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
  create: create,
  get: get,
  update: update
}
