// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  file: require("../file"),
  membership: require("../membership"),
  setup: require("../setup")
}
const shared = require("../../shared");

function clear(fileUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "DELETE FROM file_has_resource WHERE file_uuid=? AND resource=?",
      values: [fileUuid, "membership"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function getFileUuid(membershipUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM file_has_resource WHERE resource_uuid=? AND resource=?",
      values: [membershipUuid, "membership"]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

function getFile(membershipUuid) {
  return new Promise(async function(resolve, reject) {
    // get all files linked to the membership uuid
    let fileUuid = await getFileUuid(membershipUuid);
    let tmpArray = [];
    if (fileUuid.length > 0) {
      fileUuid.forEach(async function(item, index) {
        tmpArray.push(await database.file.data.get(item.file_uuid));
        if (index == fileUuid.length - 1) {
          resolve(tmpArray)
        }
      })
    } else {
      resolve()
    }
  })
}

function getFileByPath(membershipUuid, filePath) {
  return new Promise(async function(resolve, reject) {
    // get all files linked to the membership uuid
    let fileUuid = await getFileUuid(membershipUuid);
    // get all files from the file system for this particular path
    let fileByPath = await database.file.all.getByPath(filePath);
    // initialize the result array
    let tmpArray = [];
    if (fileUuid.length > 0 && fileByPath.length > 0) {
      // iterate over all file uuids available for the particular membership
      fileByPath.forEach(async function(fileByPathItem, index) {
        // check if the particular file uuid is present in the requested path
        if (fileUuid.some(function(fileUuidItem) {
          return fileUuidItem.file_uuid == fileByPathItem.uuid
        })) {
          // if a match was found push the file item data to the result array
          tmpArray.push(fileByPathItem);
        }
        // make sure that all file items where processed before resolving
        if (tmpArray.length == fileUuid.length || index == fileByPath.length - 1) {
          resolve(tmpArray)
        }
      })
    } else {
      resolve()
    }
  })
}

function getMembership(fileUuid) {
  return new Promise(async function(resolve, reject) {
    function getMembershipUuid(fileUuid) {
      return new Promise(function(resolve, reject) {
        database.setup.connection.query({
          sql: "SELECT * FROM file_has_resource WHERE file_uuid=? AND resource=?",
          values: [fileUuid, "membership"]
        }, function(error, results, fields) {
          if (error) {
            reject(error)
          } else {
            resolve(results)
          }
        })
      })
    }
    let membershipUuid = await getMembershipUuid(fileUuid);
    let tmpArray = [];
    if (membershipUuid.length > 0) {
      membershipUuid.forEach(async function(item, index) {
        tmpArray.push(await database.membership.data.get(item.resource_uuid))
        if (index == membershipUuid.length - 1) {
          resolve(tmpArray)
        }
      })
    } else {
      resolve()
    }
  })
}

function update(fileUuid, membershipArray) {
  return new Promise(async function(resolve, reject) {
    // get the file data of the requested uuid to evaluate if nested items need to be updated
    let fileData = await database.file.data.get(fileUuid);
    // initialize the array that will hold all file uuids to update
    let uuid = [];
    // evaluate wether the requested file is of the type "directory"
    if (fileData.type == "directory") {
      // get all nested file items in it
      let fileRecurring = await database.file.all.getRecurring(fileUuid);
      // start compiling all uuids to be updated
      getContent(fileRecurring);
      // function that gets all nested uuids
      function getContent(fileItem) {
        // push the uuid of the current item to the uuid array
        uuid.push(fileItem.uuid);
        // evaluate wether there is content in the file item that needs to be furtherly processed
        if (fileItem.type == "directory" && "content" in fileItem && fileItem.content.length > 0) {
          fileItem.content.map(function(item) {
            // self-invoke the function
            getContent(item);
          })
        }
      }
    } else {
      uuid.push(fileUuid)
    }
    // clear all entries of the uuids that existed before
    await Promise.all(uuid.map(async function(item) {
      await clear(item);
    }))
    if (membershipArray.length > 0) {
      // recreate the entries again
      // initialize the array for bulk inserting into the database
      let insertArray = [];
      // add all rows to be inserted to the array
      membershipArray.forEach(function(item) {
        uuid.forEach(function(uuidItem) {
          insertArray.push([uuidItem, item, "membership"])
        })
      })
      database.setup.connection.query({
        sql: "INSERT INTO file_has_resource (file_uuid, resource_uuid, resource) VALUES ?",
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

module.exports = {
  getFile: getFile,
  getFileByPath: getFileByPath,
  getMembership: getMembership,
  update: update
}
