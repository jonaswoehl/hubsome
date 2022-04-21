// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  history: require("../history"),
  setup: require("../setup"),
  token: require("../token")
}
const shared = require("../../shared");

function get(apiUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM api WHERE uuid=?",
      values: [apiUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        // parse the config data which is stored as string
        results[0].config = JSON.parse(results[0].config);
        resolve(results[0]);
      }
    })
  })
}

function create(name, description, config, active, userUuid) {
  return new Promise(async function(resolve, reject) {
    shared.debug("inside api create", true)
    let uuid = shared.uuid.create();
    let token = shared.token.create(10);
    await database.token.register("api", uuid, token);
    let tokenData = await database.token.data.getByToken(token);
    database.setup.connection.query({
      sql: "INSERT INTO api (uuid, token_uuid, name, description, config, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
      values: [uuid, tokenData.uuid, name, description, JSON.stringify(config), active, userUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        await database.history.data.create("api", uuid, "create");
        resolve();
      }
    })
  })
}

function update(apiUuid, name, description, config, active, userUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "UPDATE api SET name=?, description=?, config=?, active=?, updated_by=? WHERE uuid=?",
      values: [name, description, JSON.stringify(config), active, userUuid, apiUuid]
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
