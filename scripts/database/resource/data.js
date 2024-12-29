import connection from "../setup/connection.js";
import { create as createUuid } from "../../shared/uuid.js";
import { typeValid } from "../component/shared.js";

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid 
 * @returns {Promise<import("@hubsome/types").Resource | null>}
 */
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

/**
 * 
 * @param {import("@hubsome/types").Resource} resourceData 
 * @returns {Promise<void>}
 */
function update(resourceData) {
    return new Promise(function(resolve, reject) {
        const {
            uuid,
            code,
            name,
            description,
            template,
            identifier = null,
            backend_component_hidden = false,
            backend_component_type = null,
            updated_by
        } = resourceData;
        if (backend_component_type && !typeValid.includes(backend_component_type)) {
            throw `invalid backend component type, valid types are ${typeValid.join(", ")}`
        }
        connection.query({
            sql: "UPDATE resource SET code=?, name=?, description=?, template=?, identifier=?, backend_component_hidden=?, backend_component_type=?, updated_by=? WHERE uuid=?",
            values: [code, name, description, template, identifier, backend_component_hidden, backend_component_type, updated_by, uuid]
        }, function (error) { 
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").Resource} resourceData 
 * @returns {Promise<void>}
 */
function create(resourceData) {
    return new Promise(function(resolve, reject) {
        const {
            uuid = createUuid(),
            code,
            name,
            description,
            template,
            identifier = null,
            backend_component_hidden = false,
            backend_component_type = null,
            created_by
        } = resourceData;
        if (backend_component_type && !typeValid.includes(backend_component_type)) {
            throw `invalid backend component type, valid types are ${typeValid.join(", ")}`
        }
        connection.query({
            sql: "INSERT INTO resource (uuid, code, name, description, template, identifier, backend_component_hidden, backend_component_type, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, code, name, description, template, identifier, backend_component_hidden, backend_component_type, created_by]
        }, function (error) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid 
 * @returns {Promise<void>}
 */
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