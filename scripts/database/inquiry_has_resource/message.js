// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as message from "../message/index.js";
import * as inquiry from "../inquiry/index.js";
const database = {
    message: message,
    inquiry: inquiry
}
import * as shared from "../../shared/index.js";

function clear(inquiryUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM inquiry_has_resource WHERE resource=? AND inquiry_uuid=?",
            values: ["message", inquiryUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getInquiry(messageUuid) {
    return new Promise(async function(resolve, reject) {
        function getInquiryUuid(messageUuid) {
            return new Promise(function(resolve, reject) {
                connection.query({
                    sql: "SELECT * FROM inquiry_has_resource WHERE resource=? AND resource_uuid=?",
                    values: ["message", messageUuid]
                }, function(error, results, fields) {
                    if (error) {
                        reject(error)
                    } else {
                        resolve(results)
                    }
                })
            })
        }
        let inquiryUuid = await getInquiryUuid(messageUuid);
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

function getMessage(inquiryUuid) {
    return new Promise(async function(resolve, reject) {
        function getMessageUuid(inquiryUuid) {
            return new Promise(function(resolve, reject) {
                connection.query({
                    sql: "SELECT * FROM inquiry_has_resource WHERE inquiry_uuid=? AND resource=?",
                    values: [inquiryUuid, "message"]
                }, function(error, results, fields) {
                    if (error) {
                        reject(error)
                    } else {
                        resolve(results)
                    }
                })
            })
        }
        const messageUuid = await getMessageUuid(inquiryUuid);
        if (messageUuid.length > 0) {
            const tmpArray = [];
            for (const messageUuidItem of messageUuid) {
                const messageData = await database.message.data.get(messageUuidItem.resource_uuid);
                await database.message.shared.extend(messageData);
                tmpArray.push(messageData)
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
                insertArray.push([data.inquiry_uuid, item, "message"])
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

function create(inquiryUuid, messageUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "INSERT INTO inquiry_has_resource (inquiry_uuid, resource_uuid, resource) VALUES(?, ?, ?)",
            values: [inquiryUuid, messageUuid, "message"]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {getMessage, getInquiry, update, create};