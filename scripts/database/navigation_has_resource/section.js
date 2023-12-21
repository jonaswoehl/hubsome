import connection from "../setup/connection.js";
import * as section from "../section/index.js";

const database = {
    section: section
}


function clear(navigationUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
        sql: "DELETE FROM navigation_has_resource WHERE navigation_uuid=? AND resource=?",
        values: [navigationUuid, "section"]
        }, function(error, results, fields) {
        if (error) {
            reject(error)
        } else {
            resolve()
        }
        })
    })
}

function getSectionUuid(navigationUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM navigation_has_resource WHERE navigation_uuid=? AND resource=?",
            values: [navigationUuid, "section"]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                switch (results.lenght) {
                    case 0:
                        resolve(null);
                        break;
                    default:
                        resolve(results.map(function(item) {
                            return item.resource_uuid
                        }));
                        break;
                }
            }
        })
    })
}

function update(navigationUuid, sectionUuid) {
    return new Promise(async function(resolve, reject) {
        await clear(navigationUuid);
        if (sectionUuid.length > 0) {
            // recreate the entries again
            // initialize the array for bulk inserting into the database
            const insertArray = [];
            // add all rows to be inserted to the array
            for (const sectionUuidItem of sectionUuid) {
                insertArray.push([navigationUuid, sectionUuidItem, "section"])
            }
            connection.query({
              sql: "INSERT INTO navigation_has_resource (navigation_uuid, resource_uuid, resource) VALUES ?",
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

function create(navigationUuid, sectionUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "INSERT INTO navigation_has_resource (navigation_uuid, resource_uuid, resource) VALUES (?, ?, ?)",
            values: [navigationUuid, sectionUuid, "section"]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function removeSection(navigationUuid, sectionUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM navigation_has_resource WHERE navigation_uuid=? AND resource_uuid=? AND resource=?",
            values: [navigationUuid, sectionUuid, "section"]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {
    getSectionUuid, 
    update, 
    create, 
    removeSection
}