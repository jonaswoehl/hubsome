import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import * as file from "../../file/index.js";

/**
 * 
 * @param {import("@hubsome/types").Article} articleData 
 * @returns {Promise<void>}
 */
function create(articleData) {
    return new Promise(function (resolve, reject) {
        try {
            const {
                uuid = shared.uuid.create(),
                reference_number = null,
                name = null,
                slug = null,
                page_uuid = null,
                sitemap_exclude = false,
                version = false,
                active = false,
                description = null,
                price_sales = null,
                price_cost = null,
                stock = null,
                vendor_uuid = null,
                currency_uuid = null,
                unit_uuid = null,
                tax_rate_uuid = null,
                created_by
            } = articleData;
            if (!created_by) {
                throw "missing created_by"
            }
            connection.query({
                sql: "INSERT INTO article (uuid, reference_number, name, price_sales, price_cost, stock, slug, page_uuid, sitemap_exclude, version, active, description, vendor_uuid, currency_uuid, unit_uuid, tax_rate_uuid, created_by) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                values: [uuid, reference_number, name, price_sales, price_cost, stock, slug, page_uuid, sitemap_exclude, version, active, description, vendor_uuid, currency_uuid, unit_uuid, tax_rate_uuid, created_by]
            }, function (error, results, fields) {
                if (error) {
                    throw error
                }
                resolve()
            })
        } catch (error) {
            reject(error)
        }
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} uuid 
 * @returns {Promise<import("@hubsome/types").Article | null>}
 */
function get(uuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM article WHERE uuid=?",
            values: [uuid]
        }, async function (error, results, fields) {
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
 * @param {import("@hubsome/types").ResourceUUID} uuid 
 * @returns {Promise<void>}
 */
function remove(uuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM article WHERE uuid=?",
            values: [uuid]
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
 * @returns {Promise<import("@hubsome/types").Article[] | null>}
 */
function getActive(uuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM article WHERE uuid=? AND active=?",
            values: [uuid, true]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results[0]);
                } else {
                    resolve(null)
                }
            }
        })
    })
}

/**
 * 
 * @param {string | number} referenceNumber 
 * @returns {Promise<import("@hubsome/types").Article | null>}
 */
function getByReferenceNumber(referenceNumber) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM article WHERE reference_number=?",
            values: [referenceNumber]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results[0]);
                } else {
                    resolve(null)
                }
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").Article} articleData 
 * @returns {Promise<void>}
 */
function update(articleData) {
    return new Promise(async function (resolve, reject) {
        try {
            const {
                uuid,
                reference_number = null,
                name = null,
                slug = null,
                page_uuid = null,
                sitemap_exclude = false,
                version = false,
                active = false,
                description = null,
                price_cost = null,
                price_sales = null,
                stock = null,
                currency_uuid = null,
                unit_uuid = null,
                tax_rate_uuid = null,
                vendor_uuid = null,
                updated_by
            } = articleData;
            if (!uuid) {
                throw "missing uuid"
            }
            if (!updated_by) {
                throw "missing updated_by"
            }
            connection.query({
                sql: "UPDATE article SET reference_number=?, name=?, slug=?, page_uuid=?, sitemap_exclude=?, description=?, price_cost=?, price_sales=?, stock=?, currency_uuid=?, unit_uuid=?, tax_rate_uuid=?, version=?, active=?, vendor_uuid=?, updated_by=? WHERE uuid=?",
                values: [reference_number, name, slug, page_uuid, sitemap_exclude, description, price_cost, price_sales, stock, currency_uuid, unit_uuid, tax_rate_uuid, version, active, vendor_uuid, updated_by, uuid]
            }, function (error, results, fields) {
                if (error) {
                    throw error
                }
                resolve()
            })
        } catch (error) {
            reject(error)
        }
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} uuid 
 * @param {string} property 
 * @param {*} value 
 * @returns {Promise<void>}
 */
function updateProperty(uuid, property, value) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "UPDATE article SET ??=? WHERE uuid=?",
            values: [property, value, uuid]
        }, function (error, results, fields) {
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
    getActive,
    getByReferenceNumber,
    update,
    updateProperty,
    remove
}