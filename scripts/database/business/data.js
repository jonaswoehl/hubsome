import connection from "../setup/connection.js";
import * as file from "../../file/index.js";
import * as shared from "../../shared/index.js";

/**
 * 
 * @param {import("@hubsome/types").Business} businessData 
 * @returns {Promise<void>}
 */
function create(businessData) {
	return new Promise(function (resolve, reject) {
		const {
			uuid = shared.uuid.create(),
			name,
			alias = null,
			slug = null,
			page_uuid = null,
			sitemap_exclude = false,
			street = null,
			street_number = null,
			postal_code = null,
			city = null,
			country_uuid = null,
			reference_number = null,
			active = false,
			email_update = false,
			created_by
		} = businessData;
		if (!name) {
			throw "missing name"
		}
		if (!created_by) {
			throw "missing created_by"
		}
		connection.query({
			sql: "INSERT INTO business (uuid, name, alias, slug, page_uuid, sitemap_exclude, street, street_number, postal_code, city, country_uuid, reference_number, active, email_update, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
			values: [uuid, name, alias, slug, page_uuid, sitemap_exclude, street, street_number, postal_code, city, country_uuid, reference_number, active, email_update, created_by]
		}, async function (error, results, fields) {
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
 * @param {import("@hubsome/types").ResourceUUID} businessUuid 
 * @returns {Promise<import("@hubsome/types").Business | null>}
 */
function get(businessUuid) {
	return new Promise(function (resolve, reject) {
		connection.query({
			sql: "SELECT * FROM business WHERE uuid=?",
			values: [businessUuid]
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
 * @param {string | number} referenceNumber 
 * @returns {Promise<import("@hubsome/types").Business | null>}
 */
function getByReferenceNumber(referenceNumber) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM business WHERE reference_number=?",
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
 * @param {import("@hubsome/types").ResourceUUID} businessUuid 
 * @returns {Promise<import("@hubsome/types").Member | null>}
 */
function getMember(businessUuid) {
	return new Promise(function (resolve, reject) {
		connection.query({
			sql: "SELECT * FROM member WHERE business_uuid=?",
			values: [businessUuid]
		}, function (error, results, fields) {
			if (error) {
				reject(error)
			} else {
				resolve(results)
			}
		})
	})
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} businessUuid 
 * @returns {Promise<number>}
 */
function getMemberCount(businessUuid) {
	return new Promise(function (resolve, reject) {
		connection.query({
			sql: "SELECT COUNT(*) FROM member WHERE business_uuid=?",
			values: [businessUuid]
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
 * @param {import("@hubsome/types").ResourceUUID} businessUuid 
 * @returns {Promise<void>}
 */
function remove(businessUuid) {
	return new Promise(function (resolve, reject) {
		connection.query({
			sql: "DELETE FROM business WHERE uuid=?",
			values: [businessUuid]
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
 * @param {import("@hubsome/types").Business} businessData 
 * @returns {Promise<void>}
 */
function update(businessData) {
	return new Promise(function (resolve, reject) {
		const {
			uuid,
			name,
			alias = null,
			slug = null,
			page_uuid = null,
			sitemap_exclude = false,
			street = null,
			street_number = null,
			postal_code = null,
			city = null,
			country_uuid = null,
			reference_number = null,
			website = null,
			active = false,
			email_update = false,
			updated_by
		} = businessData;
		if (!uuid) {
			throw "missing uuid"
		}
		if (!updated_by) {
			throw "missing updated_by"
		}
		connection.query({
			sql: "UPDATE business SET name=?, alias=?, slug=?, page_uuid=?, sitemap_exclude=?, street=?, street_number=?, postal_code=?, city=?, country_uuid=?, reference_number=?, website=?, email_update=?, active=?, updated_by=? WHERE uuid=?",
			values: [name, alias, slug, page_uuid, sitemap_exclude, street, street_number, postal_code, city, country_uuid, reference_number, website, email_update, active, updated_by, uuid]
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
	getByReferenceNumber,
	getMemberCount, 
	getMember, 
	remove, 
	update 
};