// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database.setup.connection
// --------------------------------------------------
const database = {
  page: require("../page"),
  post: require("../post"),
  setup: require("../setup")
}
const shared = require("../../shared");

function create(resourceGroup, code, name, uuid) {
  return new Promise(function(resolve, reject) {
    if (uuid === null) {
      uuid = shared.uuid.create();
    }
    database.setup.connection.query({
      sql: "INSERT INTO navigation (uuid, resource_group, code, name) VALUES (?, ?, ?, ?)",
      values: [uuid, resourceGroup, code, name]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function extendSection(sectionData) {
  return new Promise(async function(resolve, reject) {
    if (sectionData.subsection === true) {
      // has a subsection assigned
      if (sectionData.resource.length > 0) {
        sectionData.resource.forEach(async function(subsectionItem, subsectionIndex) {
          Object.assign(subsectionItem, await database[subsectionItem.group].data.get(subsectionItem.uuid));
          if (subsectionIndex == sectionData.resource.length - 1) {
            resolve(sectionData)
          }
        })
      }
    } else {
      // is a singular item
      if (sectionData.resource[0].uuid !== null) {
        Object.assign(sectionData.resource[0], await database[sectionData.resource[0].group].data.get(sectionData.resource[0].uuid))
        resolve(sectionData)
      } else {
        // overwrite the array as null so the multi select does not detect is as item
        sectionData.resource = null;
        resolve(sectionData);
      }
    }
  })
}

function get(navigationUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM navigation WHERE uuid=?",
      values: [navigationUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        let result = results[0];
        if (result.section !== null) {
          let section = JSON.parse(result.section);
          result.section = section;
          if (section.length > 0) {
            section.forEach(async function(sectionItem, sectionIndex) {
              let sectionExtended = await extendSection(sectionItem);
              result.section[sectionIndex] = sectionExtended;
              if (sectionIndex == section.length - 1) {
                resolve(result)
              }
            })
          }
        } else {
          resolve(result)
        }
      }
    })
  })
}

function getByCode(code) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "SELECT * FROM navigation WHERE code=?",
      values: [code]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results[0])
      }
    })
  })
}

function remove(navigationUuid) {
  return new Promise(function(resolve, reject) {
    database.setup.connection.query({
      sql: "DELETE FROM navigation WHERE uuid=?",
      values: [navigationUuid]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

function update(navigationUuid, resourceGroup, code, name, section, userUuid) {
  return new Promise(async function(resolve, reject) {
    database.setup.connection.query({
      sql: "UPDATE navigation SET resource_group=?, code=?, name=?, section=?, updated_by=? WHERE uuid=?",
      values: [resourceGroup, code, name, JSON.stringify(section), userUuid, navigationUuid]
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
  extendSection: extendSection,
  get: get,
  getByCode: getByCode,
  remove: remove,
  update: update
}
