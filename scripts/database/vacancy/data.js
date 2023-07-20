import connection from "../setup/connection.js";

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

function create(vacancyUuid, title, description, assignment, qualification, benefit, startAt, endAt, businesUuid, divisionUuid, active, userUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "INSERT INTO vacancy (uuid, title, description, assignment, qualification, benefit, start_at, end_at, business_uuid, division_uuid, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            values: [vacancyUuid, title, description, assignment, qualification, benefit, startAt, endAt, businesUuid, divisionUuid, active, userUuid]
        }, function(error, results, fields) {
            if (error) {
                return reject(error)
            }
            resolve()
        })
    })
}

function update(vacancyUuid, title, description, assignment, qualification, benefit, startAt, endAt, businessUuid, divisionUuid, active, userUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE vacancy SET title=?, description=?, assignment=?, qualification=?, benefit=?, start_at=?, end_at=?, business_uuid=?, division_uuid=?, active=?, updated_by=? WHERE uuid=?",
            values: [title, description, assignment, qualification, benefit, startAt, endAt, businessUuid, divisionUuid, active, userUuid, vacancyUuid]
        }, function(error, results, fields) {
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



export {
    get,
    create,
    update,
    updateProperty
}