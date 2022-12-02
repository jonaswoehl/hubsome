// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as message from "../message/index.js";
import * as chat from "../chat/index.js";
const database = {
    message: message,
    chat: chat
}
import * as shared from "../../shared/index.js";

function clear(chatUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM chat_has_resource WHERE resource=? AND chat_uuid=?",
            values: ["message", chatUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getChat(messageUuid) {
    return new Promise(async function(resolve, reject) {
        function getChatUuid(messageUuid) {
            return new Promise(function(resolve, reject) {
                connection.query({
                    sql: "SELECT * FROM chat_has_resource WHERE resource=? AND resource_uuid=?",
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
        let chatUuid = await getChatUuid(messageUuid);
        if (chatUuid.length > 0) {
            let tmpArray = [];
            await Promise.all(chatUuid.map(async function(item) {
                tmpArray.push(await database.chat.data.get({
                    uuid: item.chat_uuid
                }))
            }))
            resolve(tmpArray)
        } else {
            resolve(null)
        }
    })
}

function getMessage(chatUuid) {
    return new Promise(async function(resolve, reject) {
        function getMessageUuid(chatUuid) {
            return new Promise(function(resolve, reject) {
                connection.query({
                    sql: "SELECT * FROM chat_has_resource WHERE chat_uuid=? AND resource=?",
                    values: [chatUuid, "message"]
                }, function(error, results, fields) {
                    if (error) {
                        reject(error)
                    } else {
                        resolve(results)
                    }
                })
            })
        }
        const messageUuid = await getMessageUuid(chatUuid);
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
        await clear(data.chat_uuid);
        if (data.resource.length > 0) {
            let insertArray = [];
            data.resource.forEach(function(item) {
                insertArray.push([data.chat_uuid, item, "message"])
            });
            connection.query({
                sql: "INSERT INTO chat_has_resource (chat_uuid, resource_uuid, resource) VALUES ?",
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

function create(chatUuid, messageUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "INSERT INTO chat_has_resource (chat_uuid, resource_uuid, resource) VALUES(?, ?, ?)",
            values: [chatUuid, messageUuid, "message"]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {getMessage, getChat, update, create};