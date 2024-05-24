import connection from "../setup/connection.js";
import { create as createUuid } from "../../shared/uuid.js";

function get(resourceUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM resource WHERE uuid=?",
            values: [resourceUuid]
        }, function(error, results, fields) {
            if (error) {
                return reject()
            }
            if (results.length > 0) {
                resolve(results[0])
            } else {
                resolve(null)
            }
        })
    })
}

function update(resourceData) {
    return new Promise(function(resolve, reject) {
        const {
            uuid,
            code,
            name,
            description,
            template,
            identifier = null,
            updated_by
        } = resourceData;
        connection.query({
            sql: "UPDATE resource SET code=?, name=?, description=?, template=?, identifier=?, updated_by=? WHERE uuid=?",
            values: [code, name, description, template, identifier, updated_by, uuid]
        }, function (error) { 
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function create(resourceData) {
    return new Promise(function(resolve, reject) {
        const {
            uuid = createUuid(),
            code,
            name,
            description,
            template,
            identifier = null,
            created_by
        } = resourceData;
        connection.query({
            sql: "INSERT INTO resource (uuid, code, name, description, template, identifier, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, code, name, description, template, identifier, created_by]
        }, function (error) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function remove (resourceUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM resource WHERE uuid=?",
            values: [resourceUuid]
        }, function(error) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {
    create,
    get,
    update,
    remove
};