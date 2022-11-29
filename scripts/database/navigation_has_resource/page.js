import connection from "../setup/connection.js";
import * as page from "../page/index.js";

const database = {
    page: page
}

function getPage(navigationUuid) {
    return new Promise(async function(resolve, reject) {
        function getPageUuid() {
            return new Promise(function(resolve, reject) {
                connection.query({
                    sql: "SELECT * FROM navigation_has_resource WHERE navigation_uuid=? AND resource=?",
                    values: [navigationUuid, "page"]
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

function update() {
    return new Promise(function(resolve, reject) {

    })
}

export {getPage}