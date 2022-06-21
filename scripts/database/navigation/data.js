// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as page from "../page/index.js";
import * as post from "../post/index.js";
const database = {
  page: page,
  post: post
}
import * as shared from "../../shared/index.js";

function create(resourceGroup, code, name, userUuid, uuid) {
  return new Promise(function(resolve, reject) {
    if (uuid == undefined) {
      uuid = shared.uuid.create();
    }
    connection.query({
      sql: "INSERT INTO navigation (uuid, resource_group, code, name, created_by) VALUES (?, ?, ?, ?, ?)",
      values: [uuid, resourceGroup, code, name, userUuid]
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
    if (sectionData.subsection == true) {
      // has a subsection assigned
      if (sectionData.resource.length > 0) {
        await Promise.all(sectionData.resource.map(async function(subsectionItem) {
          Object.assign(subsectionItem, await database[subsectionItem.group].data.get(subsectionItem.uuid));
        }))
      }
      resolve(sectionData);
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
    connection.query({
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
    connection.query({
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
    connection.query({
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
    connection.query({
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

export {create, extendSection, get, getByCode, remove, update};