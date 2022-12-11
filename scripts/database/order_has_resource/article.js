import connection from "../setup/connection.js";

function create(orderUuid, articleUuid, articleData) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "INSERT INTO order_has_resource (order_uuid, resource_uuid, resource, resource_data) VALUES(?, ?, ?, ?)",
            values: [orderUuid, articleUuid, "article", JSON.stringify(articleData)]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {create}