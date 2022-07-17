// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as token from "../token/index.js";
import * as history from "../history/index.js";
import * as shared from "../../shared/index.js";
const database = {
  token: token,
  history: history,
  shared: shared
}
class InitConfig {
  constructor() {
    this.access = {
      edit: false,
      read: false,
      write: false
    }
    this.resource = {
      advisor: false,
      article: false,
      business: false,
      division: false,
      member: false,
      membership: false,
      page: false,
      post: false,
      tag: false
    }
  }
}

function get(apiUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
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

function create(name, description, active, userUuid) {
  return new Promise(async function(resolve, reject) {
    let uuid = shared.uuid.create();
    let token = shared.token.create(10);
    await database.token.data.register("api", uuid, token, null, null);
    let tokenData = await database.token.data.getByToken(token);
    connection.query({
      sql: "INSERT INTO api (uuid, token_uuid, name, description, config, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
      values: [uuid, tokenData.uuid, name, description, JSON.stringify(new InitConfig()), active, userUuid]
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
    connection.query({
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

export {create, get, update};
