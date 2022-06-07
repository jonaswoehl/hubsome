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

function create(name, resource, resourceUuid, message, userUuid) {
  return new Promise(async function(resolve, reject) {
    let tokenUuid = shared.uuid.create();
    let shareUuid = shared.uuid.create();
    let token = shared.token.create(4);
    await database.token.data.register("share", shareUuid, token, null);
    let tokenData = await database.token.data.getByToken(token);
    database.setup.connection.query({
      sql: "INSERT INTO share (uuid, name, resource, resource_uuid, message, token_uuid, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
      values: [shareUuid, name, resource, resourceUuid, message, tokenData.uuid, userUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        await database.history.data.create("share", shareUuid, "create");
        resolve()
      }
    })
  })
}

function get(shareUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM share WHERE uuid=?",
      values: [shareUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0])
      }
    })
  })
}

function remove(shareUuid) {
  return new Promise(async function(resolve, reject) {
    let shareData = await get(shareUuid);
    database.setup.connection.query({
      sql: "DELETE FROM share WHERE uuid=?",
      values: [shareUuid]
    }, async function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        await database.token.data.remove(shareData.token_uuid);
        resolve();
      }
    })
  })
}

module.exports = {
  get: get,
  create: create,
  remove: remove
}
