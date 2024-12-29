import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 * 
 * @param {import("@hubsome/types").Tag} tagData 
 * @returns {Promise<void>}
 */
function create(tagData) {
    return new Promise(function (resolve, reject) {
        const {
            uuid = shared.uuid.create(),
            name,
            slug,
            description = null,
            internal = false,
            active = false,
            created_by
        } = tagData;
        for (const key in tagData) {
            switch (key) {
                case "slug":
                    if (tagData.internal === true) {
                        continue
                    }
                    break;
                default:
                    if (tagData[key] === undefined) {
                        throw `missing ${key}`
                    }
                    break;
            }
        }
        connection.query({
            sql: "INSERT INTO tag (uuid, name, slug, description, internal, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, name, slug, description, internal, active, created_by]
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
 * @param {import("@hubsome/types").ResourceUUID} tagUuid 
 * @returns {Promise<import("@hubsome/types").Tag | null>}
 */
function get(tagUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM tag WHERE uuid=?",
            values: [tagUuid]
        }, function (error, results, fields) {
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

/**
 * 
 * @param {import("@hubsome/types").Slug} slug 
 * @returns {Promise<import("@hubsome/types").Tag | null>}
 */
function getBySlug(slug) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM tag WHERE slug=?",
            values: [slug]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results[0])
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} tagUuid 
 * @returns {Promise<number>}
 */
function getPageCount(tagUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT COUNT(*) FROM page_has_resource WHERE resource=? AND resource_uuid=?",
            values: ["tag", tagUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results[0]["COUNT(*)"])
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} tagUuid 
 * @returns {Promise<number>}
 */
function getPostCount(tagUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT COUNT(*) FROM post_has_resource WHERE resource=? AND resource_uuid=?",
            values: ["tag", tagUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results[0]["COUNT(*)"])
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").Tag} tagData 
 * @returns {Promise<void>}
 */
function update(tagData) {
    return new Promise(function (resolve, reject) {
        const {
            uuid,
            name,
            slug = null,
            description = null,
            internal = false,
            active = false,
            updated_by
        } = tagData;
        connection.query({
            sql: "UPDATE tag SET name=?, slug=?, description=?, internal=?, active=?, updated_by=? WHERE uuid=?",
            values: [name, slug, description, internal, active, updated_by, uuid]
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
 * @param {import("@hubsome/types").ResourceUUID} uuid 
 * @returns {Promise<void>}
 */
function remove (uuid) {
    return new Promise (function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM tag WHERE uuid=?",
            values: [uuid]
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
    getBySlug, 
    getPageCount, 
    getPostCount, 
    remove,
    update 
};