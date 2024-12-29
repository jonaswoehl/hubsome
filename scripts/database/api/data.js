// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
class InitConfig {
    constructor() {
        this.access = {
            permission: {
                edit: false,
                read: false,
                write: false
            }
        };
        this.property = {
            exclude: null
        };
        this.resource = {
            advisor: {
                active: false,
                filter: {
                    query: null
                },
                permission: {
                    edit: true,
                    read: true,
                    write: true
                }
            },
            article: {
                active: false,
                filter: {
                    query: null
                },
                permission: {
                    edit: true,
                    read: true,
                    write: true
                }
            },
            business: {
                active: false,
                filter: {
                    query: null
                },
                permission: {
                    edit: true,
                    read: true,
                    write: true
                }
            },
            division: {
                active: false,
                filter: {
                    query: null
                },
                permission: {
                    edit: true,
                    read: true,
                    write: true
                }
            },
            member: {
                active: false,
                filter: {
                    query: null
                },
                permission: {
                    edit: true,
                    read: true,
                    write: true
                }
            },
            membership: {
                active: false,
                filter: {
                    query: null
                },
                permission: {
                    edit: true,
                    read: true,
                    write: true
                }
            },
            page: {
                active: false,
                filter: {
                    query: null
                },
                permission: {
                    edit: true,
                    read: true,
                    write: true
                }
            },
            post: {
                active: false,
                filter: {
                    query: null
                },
                permission: {
                    edit: true,
                    read: true,
                    write: true
                }
            },
            tag: {
                active: false,
                filter: {
                    query: null
                },
                permission: {
                    edit: true,
                    read: true,
                    write: true
                }
            }
        }
    }
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} apiUuid 
 * @returns {Promise<import("@hubsome/types").API | null>}
 */
function get(apiUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM api WHERE uuid=?",
            values: [apiUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results[0]);
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").API} apiData 
 * @returns {Promise<void>}
 */
function create(apiData) {
    return new Promise(async function (resolve, reject) {
        const {
            uuid,
            token_uuid,
            name = null,
            description = null,
            rate_limit = null,
            resource = null,
            resource_uuid = null,
            active = false,
            created_by
        } = apiData;
        for (const key in apiData) {
            if (apiData[key] === undefined) {
                throw `missing ${key}`
            }
        }
        connection.query({
            sql: "INSERT INTO api (uuid, token_uuid, name, description, rate_limit, resource, resource_uuid, config, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, token_uuid, name, description, rate_limit, resource, resource_uuid, JSON.stringify(new InitConfig()), active, created_by]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve();
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").API} apiData 
 * @returns {Promise<void>}
 */
function update(apiData) {
    return new Promise(function (resolve, reject) {
        const {
            uuid,
            name,
            description = null,
            rate_limit = null,
            resource = null,
            resource_uuid = null,
            config,
            active = false,
            updated_by
        } = apiData;
        if (Array.isArray(config.property.exclude) && config.property.exclude.length === 0) {
            config.property.exclude = null;
        }
        connection.query({
            sql: "UPDATE api SET name=?, description=?, rate_limit=?, resource=?, resource_uuid=?, config=?, active=?, updated_by=? WHERE uuid=?",
            values: [name, description, rate_limit, resource, resource_uuid, JSON.stringify(config), active, updated_by, uuid]
        }, function (error, results, fields) {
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
 * @param {import("@hubsome/types").API} apiData 
 * @returns {Promise<void>}
 */
function updateToken(apiData) {
    return new Promise(function (resolve, reject) {
        const {
            uuid,
            token_uuid,
            updated_by
        } = apiData;
        connection.query({
            sql: "UPDATE api SET token_uuid=?, updated_by=? WHERE uuid=?",
            values: [token_uuid, updated_by, uuid]
        }, function (error, results, fields) {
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
 * @param {import("@hubsome/types").ResourceUUID} apiUuid 
 * @returns {Promise<void>}
 */
function remove(apiUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM api WHERE uuid=?",
            values: [apiUuid]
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
    create,
    get,
    update,
    updateToken,
    remove
}