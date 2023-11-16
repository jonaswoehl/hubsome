import connection from "../setup/connection.js";

function updateProperty(resource, uuid, property, value) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE ?? SET ??=? WHERE uuid=?",
            values: [resource, property, value, uuid]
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
    updateProperty
}