// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

const status = [{
    name: "Offen",
    uuid: "open"
}, 
{
    name: "In Bearbeitung",
    uuid: "processing"
},
{
    name: "Gelöst",
    uuid: "resolved"
}, {
    name: "Abgelehnt",
    uuid: "rejected"
}, {
    name: "Aufgeschoben",
    uuid: "halted"
}]

function get(inquiryUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM inquiry WHERE uuid=?",
            values: [inquiryUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results[0])
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function create(title, config, status, inquiryUuid) {
    return new Promise(function(resolve, reject) {
        const uuid = inquiryUuid !== undefined ? inquiryUuid : shared.uuid.create();
        connection.query({
            sql: "INSERT INTO inquiry (uuid, title, config, status) VALUES (?, ?, ?, ?)",
            values: [uuid, title, JSON.stringify(config), status]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function update(data) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE inquiry SET title=?, status=? WHERE uuid=?",
            values: [data.title, data.status, data.uuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {get, create, update, status};