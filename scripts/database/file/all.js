// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import path from "path";
import connection from "../setup/connection.js";
import * as file from "../file/index.js";
const database = {
  file: file
}
import * as shared from "../../shared/index.js";

function clearByResourceGroup(resourceGroup) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "DELETE FROM file WHERE resource_group=?",
      values: [resourceGroup]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function get() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM file"
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        results.forEach(function(resultItem) {
          try {
            resultItem.config = JSON.parse(resultItem.config)
          } catch(error) {
            // to do
          }
        })
        resolve(results)
      }
    })
  })
}

function getByKind(kind) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM file WHERE kind=?",
      values: [kind]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        results.forEach(function(resultItem) {
          try {
            resultItem.config = JSON.parse(resultItem.config)
          } catch(error) {
            // to do
          }
        })
        resolve(results)
      }
    })
  })
}

function getByPath(path) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM file WHERE path=? ORDER BY type ASC, name ASC",
      values: [path]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          results.forEach(function(resultItem) {
            try {
              resultItem.config = JSON.parse(resultItem.config)
            } catch(error) {
              // to do
            }
          })
        }
        resolve(results)
      }
    })
  })
}

function getByPathRegex(pathRegex) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM file WHERE path REGEXP ? ORDER BY type ASC, path ASC, name ASC",
      values: [pathRegex]
    }, function(error, results, fields) {
      if (error) {
        console.log(error)
        reject(error)
      } else {
        if (results.length > 0) {
          results.forEach(function(resultItem) {
            try {
              resultItem.config = JSON.parse(resultItem.config)
            } catch(error) {
              // to do
            }
          })
          resolve(results)
        } else {
          resolve(null)
        }
      }
    })
  })
}

function getRecurring(fileUuid) {
  return new Promise(async function(resolve, reject) {
    try {
      let rootData = await database.file.data.get(fileUuid);
      resolve(await extendRecurring(rootData));
    } catch(error) {
      reject(error);
    }
  })
}

function extendRecurring(rootData) {
  return new Promise(async function(resolve, reject) {
    await getSiblings(rootData);
    async function getSiblings(fileItem) {
      if (fileItem.type == "directory") {
        fileItem.content = await getByPath(path.join(fileItem.path, fileItem.name));
        if (fileItem.content.length > 0) {
          await Promise.all(fileItem.content.map(async function(item) {
            await getSiblings(item);
          }))
        }
      }
      return fileItem;
    }
    resolve(rootData)
  })
}

export {clearByResourceGroup, get, getByKind, getByPath, getByPathRegex, getRecurring};