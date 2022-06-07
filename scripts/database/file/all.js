// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const path = require("path");
const database = {
  file: {
    data: require("./data")
  },
  setup: require("../setup")
}
const shared = require("../../shared");

function clearByResourceGroup(resourceGroup) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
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
    database.setup.connection.query({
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
    database.setup.connection.query({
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
    database.setup.connection.query({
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


module.exports = {
  clearByResourceGroup: clearByResourceGroup,
  get: get,
  getByKind: getByKind,
  getByPath: getByPath,
  getRecurring: getRecurring
}
