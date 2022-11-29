import connection from "../setup/connection.js";

function removeSection(sectionUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM section_has_resource WHERE section_uuid=?",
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


export {removeSection}