import connection from "../setup/connection.js";
import { create as createUuid } from "../../shared/uuid.js";
const shared = {
    uuid: {
        create: createUuid
    }
}

function create(sectionData) {
    return new Promise(function(resolve, reject) {
        console.log(sectionData)
        const {
            uuid,
            title = null,
            subdivided,
            created_by
        } = sectionData;
        connection.query({
            sql: "INSERT INTO section (uuid, title, subdivided, created_by) VALUES (?, ?, ?, ?)",
            values: [uuid, title, subdivided, created_by]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function get(sectionUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM section WHERE uuid=?",
            values: [sectionUuid]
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

function update(sectionData) {
    return new Promise(function(resolve, reject) {
        const {
            uuid,
            title,
            subdivided,
            updated_by
        } = sectionData;
        connection.query({
            sql: "UPDATE section SET title=?, subdivided=?, updated_by=? WHERE uuid=?",
            values: [title, subdivided, updated_by, uuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function remove(sectionUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM section WHERE uuid=?",
            values: [sectionUuid]
        }, function(error, results, fields) {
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
    update, 
    create, 
    remove
}