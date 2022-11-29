import connection from "../setup/connection.js";

import * as page from "../page/index.js";
const database = {
    page: page
}

function clear(sectionUuid) {
    return new Promise(function(resolve, reject) {
      connection.query({
        sql: "DELETE FROM section_has_resource WHERE section_uuid=? AND resource=?",
        values: [sectionUuid, "page"]
      }, function(error, results, fields) {
        if (error) {
          reject(error)
        } else {
          resolve()
        }
      })
    })
  }

function getPage(sectionUuid) {
    return new Promise(async function(resolve, reject) {
        function getPageUuid() {
            return new Promise(function(resolve, reject) {
                connection.query({
                    sql: "SELECT * FROM section_has_resource WHERE section_uuid=? AND resource=?",
                    values: [sectionUuid, "page"]
                }, function(error, results, fields) {
                    if (error) {
                        reject(error)
                    } else {
                        if (results.length > 0) {
                            resolve(results)
                        } else {
                            resolve(null)
                        }
                    }
                })            
            })
        }
        const pageUuid = await getPageUuid();
        if (pageUuid !== null) {
            const tmpArray = [];
            await Promise.all(pageUuid.map(async function(pageItem) {
                const pageData = await database.page.data.get(pageItem.resource_uuid);
                await database.page.shared.extend(pageData);
                tmpArray.push(pageData)
            }))
            resolve(tmpArray)
        } else {
            resolve(null)
        }
    })

}

function update(sectionUuid, pageUuid) {
    return new Promise(async function(resolve, reject) {
        await clear(sectionUuid);
        if (pageUuid.length > 0) {
            // recreate the entries again
            // initialize the array for bulk inserting into the database
            const insertArray = [];
            // add all rows to be inserted to the array
            for (const pageUuidItem of pageUuid) {
                insertArray.push([sectionUuid, pageUuidItem, "page"])
            }
            connection.query({
              sql: "INSERT INTO section_has_resource (section_uuid, resource_uuid, resource) VALUES ?",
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

export {getPage, update}