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

function get(sectionUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM section_has_resource WHERE section_uuid=? AND resource=?",
            values: [sectionUuid, resource]
        }, function (error, results) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results.map(function(item) {
                        return item.resource_uuid
                    }))
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function getItems(sectionUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM section_has_resource WHERE section_uuid=?",
            values: [sectionUuid]
        }, function (error, results) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results.map(function(item) {
                        return {
                            uuid: item.resource_uuid,
                            resource: item.resource
                        }
                    }))
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function getByResource(resourceUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM section_has_resource WHERE resource_uuid=? AND resource=?",
            values: [resourceUuid, resource]
        }, function (error, results) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results.map(function(item) {
                        return item.section_uuid
                    }))
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function clearItems(sectionUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM section_has_resource WHERE section_uuid=?",
            values: [sectionUuid]
        }, function (error) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getSection(sectionUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM section_has_resource WHERE section_uuid=?",
            values: [sectionUuid]
        }, function (error, results) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results)
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function updateItems(sectionUuid, resourceArray) {
    return new Promise(async function (resolve, reject) {
        await clearItems(sectionUuid);
        if (!resourceArray) {
            return resolve()
        }
        if (!Array.isArray(resourceArray)) {
            return reject("no array")
        }
        if (resourceArray.length === 0) {
            return resolve()
        }
        const insertArray = resourceArray.map(function (item) {
            return [sectionUuid, item.uuid, item.resource]
        });
        connection.query({
            sql: "INSERT INTO section_has_resource (section_uuid, resource_uuid, resource) VALUES ?",
            values: [insertArray]
        }, function (error) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}


export {
    removeSection,
    get,
    getItems,
    getByResource,
    clearItems,
    getSection,
    updateItems
}