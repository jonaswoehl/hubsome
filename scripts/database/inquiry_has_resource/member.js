// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as member from "../member/index.js";
import * as inquiry from "../inquiry/index.js";
const database = {
    member: member,
    inquiry: inquiry
}
import * as shared from "../../shared/index.js";

function clear(inquiryUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM inquiry_has_resource WHERE resource=? AND inquiry_uuid=?",
            values: ["member", inquiryUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getInquiry(memberUuid) {
    return new Promise(async function(resolve, reject) {
        const inquiryUuid = await getInquiryUuid(memberUuid);
        if (inquiryUuid !== null) {
            const tmpArray = [];
            for (const inquiryUuidItem of inquiryUuid) {
                const inquiryData = await database.inquiry.data.get(inquiryUuidItem);
                await database.inquiry.shared.extend(inquiryData);
                tmpArray.push(inquiryData)
            }
            resolve(tmpArray)
        } else {
            resolve(null)
        }
    })
}

function getInquiryUuid(memberUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM inquiry_has_resource WHERE resource=? AND resource_uuid=?",
            values: ["member", memberUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    const uuid = [];
                    for (const inquiryUuidItem of results) {
                        uuid.push(inquiryUuidItem.inquiry_uuid)
                    }
                    resolve(uuid)
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function getMember(inquiryUuid) {
    return new Promise(async function(resolve, reject) {
        function getMemberUuid(inquiryUuid) {
            return new Promise(function(resolve, reject) {
                connection.query({
                    sql: "SELECT * FROM inquiry_has_resource WHERE inquiry_uuid=? AND resource=?",
                    values: [inquiryUuid, "member"]
                }, function(error, results, fields) {
                    if (error) {
                        reject(error)
                    } else {
                        resolve(results)
                    }
                })
            })
        }
        const memberUuid = await getMemberUuid(inquiryUuid);
        if (memberUuid.length > 0) {
            const tmpArray = [];
            for (const memberUuidItem of memberUuid) {
                const memberData = await database.member.data.get(memberUuidItem.resource_uuid);
                await database.member.shared.extend(memberData);
                tmpArray.push(memberData);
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
                insertArray.push([data.inquiry_uuid, item, "member"])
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

export {getMember, getInquiry, getInquiryUuid, update};