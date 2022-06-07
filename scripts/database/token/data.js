// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  setup: require("../setup")
}
const shared = require("../../shared");

function destroy(resource, token) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "DELETE FROM token WHERE resource=? AND token=?",
      values: [resource, token]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function get(tokenUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM token WHERE uuid=?",
      values: [tokenUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0])
      }
    })
  })
}

function getByToken(token) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM token WHERE token=?",
      values: [token]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0])
      }
    })
  })
}

function register(resource, resourceUuid, token, config) {
  return new Promise(function(resolve, reject) {
    let uuid = shared.uuid.create();
    if (config !== null && typeof config == "object") {
      config = JSON.stringify(config)
    }
    database.setup.connection.query({
      sql: "INSERT INTO token (uuid, resource, resource_uuid, token, config) VALUES (?, ?, ?, ?, ?)",
      values: [uuid, resource, resourceUuid, token, config]
    }, function(error, results, fields) {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    })
  })
}

function remove(tokenUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "DELETE FROM token WHERE uuid=?",
      values: [tokenUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function verify(token) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM token WHERE token=?",
      values: [token]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        // if a matching token was found, the array length is > 0
        if (typeof results !== "undefined" && results.length > 0) {
          try {
            results[0].config = JSON.parse(results[0].config)
          } catch(error) {
            // to do
          }
          // with uuid and token matching there can only be one result, so the first element of the array is resolved
          resolve(results[0]);
        } else {
          // reject into catch statement if no matching token was found
          reject("no matching token found");
        }
      }
    })
  })
}

module.exports = {
  destroy: destroy,
  get: get,
  getByToken: getByToken,
  register: register,
  remove: remove,
  verify: verify
}
