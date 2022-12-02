// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as advisor from "../advisor/index.js";
import * as inquiry from "../inquiry/index.js";
const database = {
    advisor: advisor,
    inquiry: inquiry
}
import * as shared from "../../shared/index.js";

function clear(inquiryUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM inquiry_has_resource WHERE resource=? AND inquiry_uuid=?",
            values: ["advisor", inquiryUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getInquiry(advisorUuid) {
    return new Promise(async function(resolve, reject) {
        function getInquiryUuid(advisorUuid) {
            return new Promise(function(resolve, reject) {
                connection.query({
                    sql: "SELECT * FROM inquiry_has_resource WHERE resource=? AND resource_uuid=?",
                    values: ["advisor", advisorUuid]
                }, function(error, results, fields) {
                    if (error) {
                        reject(error)
                    } else {
                        resolve(results)
                    }
                })
            })
        }
        let inquiryUuid = await getInquiryUuid(advisorUuid);
        if (inquiryUuid.length > 0) {
            let tmpArray = [];
            await Promise.all(inquiryUuid.map(async function(item) {
                tmpArray.push(await database.inquiry.data.get({
                    uuid: item.inquiry_uuid
                }))
            }))
            resolve(tmpArray)
        } else {
            resolve(null)
        }
    })
}

function getAdvisor(inquiryUuid) {
    return new Promise(async function(resolve, reject) {
        function getAdvisorUuid(inquiryUuid) {
            return new Promise(function(resolve, reject) {
                connection.query({
                    sql: "SELECT * FROM inquiry_has_resource WHERE inquiry_uuid=? AND resource=?",
                    values: [inquiryUuid, "advisor"]
                }, function(error, results, fields) {
                    if (error) {
                        reject(error)
                    } else {
                        resolve(results)
                    }
                })
            })
        }
        const advisorUuid = await getAdvisorUuid(inquiryUuid);
        if (advisorUuid.length > 0) {
            const tmpArray = [];
            for (const advisorUuidItem of advisorUuid) {
                const advisorData = await database.advisor.data.get(advisorUuidItem.resource_uuid);
                await database.advisor.shared.extend(advisorData);
                tmpArray.push(advisorData)
            }
            resolve(tmpArray);
        } else {
            resolve(null)
        }
    })
}

function update(data) {
    return new Promise(async function(resolve, reject) {
        await clear(data.inquiry_uuid);
        if (data.resource.length > 0) {
            let insertArray = [];
            data.resource.forEach(function(item) {
                insertArray.push([data.inquiry_uuid, item, "advisor"])
            });
            connection.query({
                sql: "INSERT INTO inquiry_has_resource (inquiry_uuid, resource_uuid, resource) VALUES ?",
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

export {getAdvisor, getInquiry, update};