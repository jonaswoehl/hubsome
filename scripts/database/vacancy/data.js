import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

function get(vacancyUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM vacancy WHERE uuid=?",
            values: [vacancyUuid]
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

function create(vacancyData) {
    return new Promise(function(resolve, reject) {
        const {
            uuid = shared.uuid.create(),
            title = null,
            description = null,
            assignment = null,
            qualification = null,
            benefit = null,
            start_at = null,
            end_at = null,
            business_uuid = null,
            division_uuid = null,
            active = false,
            created_by
        } = vacancyData;
        connection.query({
            sql: "INSERT INTO vacancy (uuid, title, description, assignment, qualification, benefit, start_at, end_at, business_uuid, division_uuid, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, title, description, assignment, qualification, benefit, start_at, end_at, business_uuid, division_uuid, active, created_by]
        }, function(error, results, fields) {
            if (error) {
                return reject(error)
            }
            resolve()
        })
    })
}

function update(vacancyData) {
    return new Promise(function(resolve, reject) {
        const {
            uuid = shared.uuid.create(),
            title = null,
            description = null,
            assignment = null,
            qualification = null,
            benefit = null,
            start_at = null,
            end_at = null,
            business_uuid = null,
            division_uuid = null,
            active = false,
            updated_by
        } = vacancyData;
        connection.query({
            sql: "UPDATE vacancy SET title=?, description=?, assignment=?, qualification=?, benefit=?, start_at=?, end_at=?, business_uuid=?, division_uuid=?, active=?, updated_by=? WHERE uuid=?",
            values: [title, description, assignment, qualification, benefit, start_at, end_at, business_uuid, division_uuid, active, updated_by, uuid]
        }, function(error) {
            if (error) {
                return reject(error)
            }
            resolve()
        })
    })
}

function updateProperty(uuid, property, value) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE vacancy SET ??=? WHERE uuid=?",
            values: [property, value, uuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function remove(uuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM vacancy WHERE uuid=?",
            values: [uuid]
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
    get,
    create,
    update,
    updateProperty,
    remove
}