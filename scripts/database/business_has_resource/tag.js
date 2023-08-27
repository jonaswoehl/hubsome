/*
needs to be defined as object in order to be able to call the scripts the same way as inside the routes
e.g. setup.connection
*/
import connection from "../setup/connection.js";
import * as tag from "../tag/index.js";
import * as business from "../business/index.js";
const database = {
    tag: tag,
    business: business
}

import * as shared from "../../shared/index.js";

/*
clears all links between a business and its tags
used e.g. in the course of updating the links by clearing and rewriting them all
usage:
  businessHasTag.clear([businessUuid])
*/
function clear(businessUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM business_has_resource WHERE business_uuid=? AND resource=?",
            values: [businessUuid, "tag"]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

/*
returns an array of all linked tags of a certain business by its uuid
usage:
  businessHasTag.getTag(businessUuid)
*/
function getTag(businessUuid) {
    return new Promise(async function (resolve, reject) {
        const tagUuid = await getTagUuid(businessUuid);
        if (tagUuid !== null) {
            const tmpArray = [];
            for (const tagUuidItem of tagUuid) {
                const tagData = await database.tag.data.get(tagUuidItem);
                tmpArray.push(tagData)
            }
            resolve(tmpArray);
        } else {
            resolve(null)
        }
    })
}


function getTagUuid(businessUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM business_has_resource WHERE business_uuid=? AND resource=?",
            values: [businessUuid, "tag"]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    const uuid = [];
                    for (const resultItem of results) {
                        uuid.push(resultItem.resource_uuid)
                    }
                    resolve(uuid)
                } else {
                    resolve(null)
                }
            }
        })
    })
}
/*
returns an array of all linked businesses to an tag by his uuid
usage:
  businessHasTag.getBusiness([tagUuid])
*/
function getBusiness(tagUuid) {
    return new Promise(async function (resolve, reject) {
        async function getBusinessUuid(tagUuid) {
            return new Promise(function (resolve, reject) {
                connection.query({
                    sql: "SELECT * FROM business_has_resource WHERE resource_uuid=? AND resource=?",
                    values: [tagUuid, "tag"]
                }, function (error, results, fields) {
                    if (error) {
                        reject(error)
                    } else {
                        resolve(results)
                    }
                })
            })
        }

        let businessUuid = await getBusinessUuid(tagUuid);
        let tmpArray = null;
        if (businessUuid.length > 0) {
            tmpArray = [];
            for (const item of businessUuid) {
                tmpArray.push(await database.business.data.get(item.business_uuid))
            }
        };
        resolve(tmpArray);
    })
}

function removeTag(tagUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM business_has_resource WHERE resource_uuid=? AND resource=?",
            values: [tagUuid, "tag"]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function removeBusiness(businessUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM business_has_resource WHERE business_uuid=? AND resource=?",
            values: [businessUuid, "tag"]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

/*
updates the links of a business and its tags by deleting all links and rewriting them
usage:
  businessHasTag.update([businessUuid], [tagArray])
*/
function update(businessUuid, tagArray) {
    return new Promise(async function (resolve, reject) {
        // clear all entries associated with the business uuid
        await clear(businessUuid);
        if (tagArray.length > 0) {
            // recreate the entries again
            // initialize the array for bulk inserting into the database
            let insertArray = [];
            // add all rows to be inserted to the array
            tagArray.forEach(function (item) {
                insertArray.push([businessUuid, item, "tag"])
            })
            connection.query({
                sql: "INSERT INTO business_has_resource (business_uuid, resource_uuid, resource) VALUES ?",
                values: [insertArray]
            }, function (error, results, fields) {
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

export { 
    clear, 
    getTag, 
    getBusiness, 
    removeTag, 
    removeBusiness, 
    update 
};