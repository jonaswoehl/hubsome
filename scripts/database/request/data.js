// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

class Message {
    constructor(senderUuid, senderResource, type, message) {
        this.sender = {
            uuid: senderUuid,
            resource: senderResource
        };
        this.type = type;
        this.message = message;
        this.created_at = new Date();
        this.uuid = shared.uuid.create();
    }
}

function get(data) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM request WHERE uuid=?",
            values: [data.uuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                results[0].conversation = JSON.parse(results[0].conversation);
                results[0].config = JSON.parse(results[0].config)
                resolve(results[0])
            }
        })
    })
}

function create(data) {
    return new Promise(function(resolve, reject) {
        let uuid;
        if ("uuid" in data) {
            uuid = data.uuid
        } else {
            uuid = shared.uuid.create()
        }
        let conversation = [];
        conversation.push(new Message(data.sender.uuid, data.sender.resource, "request", data.message))
        connection.query({
            sql: "INSERT INTO request (uuid, title, conversation, config, status, active) VALUES (?, ?, ?, ?, ?, ?)",
            values: [uuid, data.title, JSON.stringify(conversation), JSON.stringify(data.config), data.status, data.active]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function updateConversation(data) {
    return new Promise(async function(resolve, reject) {
        let request = await get({
            uuid: data.request_uuid
        });
        request.conversation.push(new Message(data.resource_uuid, data.resource, data.type, data.message))
        connection.query({
            sql: "UPDATE request SET conversation=? WHERE uuid=?",
            values: [JSON.stringify(request.conversation), data.request_uuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {get, create, updateConversation};