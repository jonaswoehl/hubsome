// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import * as chatShared from "./shared.js";
const database = {
    chat: {
        shared: chatShared
    }
}

class Message {
    constructor(senderUuid, senderResource, type, message) {
        this.uuid = shared.uuid.create();
        this.type = type;
        this.sender = {
            uuid: senderUuid,
            resource: senderResource
        };
        this.message = message;
        this.created_at = new Date();
        this.updated_at = null;
        this.seen = false;
    }
}

function get(chatUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM chat WHERE uuid=?",
            values: [chatUuid]
        }, async function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    await database.chat.shared.extend(results[0]);
                    resolve(results[0])
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function getByResource(resourceUuid, resource) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM chat WHERE resource_uuid=? AND resource=?",
            values: [resourceUuid, resource]
        }, async function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(await database.chat.shared.extend(results[0]))
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function create(uuid, resource, resourceUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "INSERT INTO chat (uuid, resource, resource_uuid) VALUES (?, ?, ?)",
            values: [uuid, resource, resourceUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function setActive(chatUuid, active) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE chat SET active=? WHERE uuid=?",
            values: [active, chatUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function validateResource(chatUuid, resource, resourceUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM chat WHERE uuid=? AND resource=? AND resource_uuid=? AND active=?",
            values: [chatUuid, resource, resourceUuid, true]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(true)
                } else {
                    resolve(false)
                }
            }
        })
    })
}

function updateConversation(chatUuid, senderUuid, senderResource, type, messageContent) {
    return new Promise(async function(resolve, reject) {
        const chatData = await get(chatUuid);
        const message = new Message(senderUuid, senderResource, type, messageContent);
        if (chatData.conversation == null || Array.isArray(chatData.conversation) == false) {
            chatData.conversation = [];
        }
        chatData.conversation.push(message);
        connection.query({
            sql: "UPDATE chat SET conversation=? WHERE uuid=?",
            values: [JSON.stringify(chatData.conversation), chatUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(message)
            }
        })
    })
}

function setMessageSeen(chatUuid, type) {
    return new Promise(async function(resolve, reject) {
        const chatData = await get(chatUuid);
        if (chatData.conversation !== null) {
            chatData.conversation.forEach(function(conversationItem) {
                if (conversationItem.type == type && conversationItem.seen == false) {
                    conversationItem.seen = true
                }
            })
        }
        connection.query({
            sql: "UPDATE chat SET conversation=? WHERE uuid=?",
            values: [JSON.stringify(chatData.conversation), chatUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {create, get, getByResource, setActive, setMessageSeen, updateConversation, validateResource};