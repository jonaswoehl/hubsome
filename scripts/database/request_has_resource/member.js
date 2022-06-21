// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as member from "../member/index.js";
import * as request from "../request/index.js";
const database = {
    member: member,
    request: request
}
import * as shared from "../../shared/index.js";

function clear(requestUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM request_has_resource WHERE resource=? AND request_uuid=?",
            values: ["member", requestUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getRequest(memberUuid) {
    return new Promise(async function(resolve, reject) {
        function getRequestUuid(memberUuid) {
            return new Promise(function(resolve, reject) {
                connection.query({
                    sql: "SELECT * FROM request_has_resource WHERE resource=? AND resource_uuid=?",
                    values: ["member", memberUuid]
                }, function(error, results, fields) {
                    if (error) {
                        reject(error)
                    } else {
                        resolve(results)
                    }
                })
            })
        }
        let requestUuid = await getRequestUuid(memberUuid);
        shared.debug("request uuid", requestUuid)
        if (requestUuid.length > 0) {
            let tmpArray = [];
            await Promise.all(requestUuid.map(async function(item) {
                tmpArray.push(await database.request.data.get({
                    uuid: item.request_uuid
                }))
            }))
            resolve(tmpArray)
        } else {
            resolve(null)
        }
    })
}

function getMember(data) {
    return new Promise(async function(resolve, reject) {
        function getMemberUuid(requestUuid) {
            return new Promise(function(resolve, reject) {
                connection.query({
                    sql: "SELECT * FROM request_has_resource WHERE request_uuid=? AND resource=?",
                    values: [requestUuid, "member"]
                }, function(error, results, fields) {
                    if (error) {
                        reject(error)
                    } else {
                        resolve(results)
                    }
                })
            })
        }
        let memberUuid = await getMemberUuid(data.request_uuid);
        if (memberUuid.length > 0) {
            let tmpArray = [];
            await Promise.all(memberUuid.map(async function(item) {
                tmpArray.push(await database.member.data.get(item.resource_uuid))
            }))
            resolve(tmpArray);
        } else {
            resolve(null)
        }
    })
}

function update(data) {
    return new Promise(async function(resolve, reject) {
        await clear(data.request_uuid);
        if (data.resource.length > 0) {
            let insertArray = [];
            data.resource.forEach(function(item) {
                insertArray.push([data.request_uuid, item, "member"])
            });
            connection.query({
                sql: "INSERT INTO request_has_resource (request_uuid, resource_uuid, resource) VALUES ?",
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

export {getMember, getRequest, update};