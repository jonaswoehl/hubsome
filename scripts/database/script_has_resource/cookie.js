// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as cookie from "../cookie/index.js";
const database = {
    cookie: cookie
}
import * as shared from "../../shared/index.js";

function clear(scriptUuid) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "DELETE FROM script_has_resource WHERE script_uuid=? AND resource=?",
      values: [scriptUuid, "cookie"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function getScript(cookieUuid) {
  return new Promise(async function(resolve, reject) {
    function getScriptUuid(cookieUuid) {
      return new Promise(function(resolve, reject) {
        connection.query({
          sql: "SELECT * FROM script_has_resource WHERE resource_uuid=? AND resource=?",
          values: [cookieUuid, "cookie"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    const scriptUuid = await getScriptUuid(cookieUuid);
    let tmpArray = null;
    if (scriptUuid.length > 0) {
      tmpArray = [];
      await Promise.all(scriptUuid.map(async function(item) {
        tmpArray.push(await database.script.data.get(item.script_uuid))
      }))
    }
    resolve(tmpArray)
  })
}

function getCookie(scriptUuid) {
  return new Promise(async function(resolve, reject) {
    // get all cookies associated with the post
    function getCookieUuid(scriptUuid) {
      return new Promise(function(resolve, reject) {
        connection.query({
          sql: "SELECT * FROM script_has_resource WHERE script_uuid=? AND resource=?",
          values: [scriptUuid, "cookie"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    const cookieUuid = await getCookieUuid(scriptUuid);
    let tmpArray = null;
    if (cookieUuid.length > 0) {
      tmpArray = [];
      await Promise.all(cookieUuid.map(async function(item) {
        tmpArray.push(await database.cookie.data.get(item.resource_uuid))
      }))
    }
    resolve(tmpArray)
  })
}

function update(scriptUuid, cookieArray) {
  return new Promise(async function(resolve, reject) {
    await clear(scriptUuid);
    if (cookieArray !== null && cookieArray.length > 0) {
      let insertArray = [];
      cookieArray.forEach(function(item) {
        insertArray.push([scriptUuid, item, "cookie"])
      })
      connection.query({
        sql: "INSERT INTO script_has_resource (script_uuid, resource_uuid, resource) VALUES ?",
        values: [insertArray]
      }, function(error, results, fields) {
        if (error) {
          reject(error)
        } else {
          resolve()
        }
      })
    } else {
      resolve()
    }
  })
}

export {getScript, getCookie, update};