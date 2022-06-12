// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  setup: require("../setup")
}
const shared = require("../../shared");

function get(uuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM mailbox WHERE uuid=?",
      values: [uuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          results[0].password = shared.password.decrypt(results[0].password)
          resolve(results[0])
        } else {
          resolve(null)
        }
      }
    })
  })
}

function create(data) {
  return new Promise(async function(resolve, reject) {
    let uuid;
    if (data.uuid) {
      uuid = data.uuid
    } else {
      uuid = shared.uuid.create()
    }
    let password = data.password;
    try {
      password = shared.password.encrypt(data.password)
    } catch(error) {
      reject(error)
    }
    database.setup.connection.query({
      sql: "INSERT INTO mailbox (uuid, title, description, name, address, server, user, password, standard, active, config, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      values: [uuid, data.title, data.description, data.name, data.address, data.server, data.user, password, data.standard, data.active, JSON.stringify(data.config), data.user_uuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function update(data) {
  return new Promise(async function(resolve, reject) {
    let password = data.password;
    try {
      password = shared.password.encrypt(data.password)
    } catch(error) {
      reject(error)
    }
    database.setup.connection.query({
      sql: "UPDATE mailbox SET title=?, description=?, name=?, address=?, server=?, user=?, password=?, standard=?, active=?, config=?, updated_by=? WHERE uuid=?",
      values: [data.title, data.description, data.name, data.address, data.server, data.user, password, data.standard, data.active, JSON.stringify(data.config), data.user_uuid, data.uuid]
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
