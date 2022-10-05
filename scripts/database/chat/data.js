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

function get() {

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

export {create, get};