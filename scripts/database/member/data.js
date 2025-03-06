import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import { Init as ConfigInit } from "./config.js";
import { encrypt } from "../../shared/password.js";

/**
 * 
 * @param {import("@hubsome/types").Member | import("@hubsome/types").MemberTemplate} memberData 
 * @param {import("@hubsome/types").ResourceIdentifier} [resourceCode] 
 * @returns {Promise<void>}
 */
function create(memberData, resourceCode) {
    return new Promise(function (resolve, reject) {
        const {
            uuid = shared.uuid.create(),
            business_uuid = null,
            gender_uuid = null,
            first_name = null,
            last_name = null,
            email,
            password = null,
            slug = null,
            page_uuid = null,
            sitemap_exclude = false,
            config = new ConfigInit(),
            active = false,
            created_by
        } = memberData;
        if (!email) {
            throw "missing email"
        }
        if (!created_by) {
            throw "missing created_by"
        }
        connection.query({
            sql: "INSERT INTO ?? (uuid, business_uuid, gender_uuid, first_name, last_name, email, password, slug, page_uuid, sitemap_exclude, config, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            values: [resourceCode ?? "member", uuid, business_uuid, gender_uuid, first_name, last_name, email, password ? encrypt(password) : password, slug, page_uuid, sitemap_exclude, JSON.stringify(config), active, created_by]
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
 * @param {import("@hubsome/types").ResourceUUID} memberUuid 
 * @param {import("@hubsome/types").ResourceIdentifier} [resourceCode] 
 * @returns {Promise<import("@hubsome/types").Member | import("@hubsome/types").MemberTemplate | null>}
 */
function get(memberUuid, resourceCode) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM ?? WHERE uuid=?",
            values: [resourceCode ?? "member", memberUuid]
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
 * @param {string} memberEmail 
 * @returns {Promise<import("@hubsome/types").ResourceUUID>}
 */
function getUuid(memberEmail) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT uuid FROM member WHERE email=?",
            values: [memberEmail]
        }, function (error, results, fields) {
            if (error) {
                reject(error);
            } else {
                resolve(results[0].uuid);
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} memberUuid 
 * @param {import("@hubsome/types").ResourceIdentifier} [resourceCode] 
 * @returns {Promise<void>}
 */
function remove(memberUuid, resourceCode) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM ?? WHERE uuid=?",
            values: [resourceCode ?? "member", memberUuid]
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
 * @param {import("@hubsome/types").Member | import("@hubsome/types").MemberTemplate} memberData 
 * @param {import("@hubsome/types").ResourceIdentifier} [resourceCode] 
 * @returns {Promise<void>}
 */
function update(memberData, resourceCode) {
    return new Promise(async function (resolve, reject) {
        const {
            uuid,
            business_uuid = null,
            gender_uuid = null,
            first_name = null,
            last_name = null,
            email,
            password = null,
            slug = null,
            page_uuid = null,
            sitemap_exclude = false,
            active = false,
            updated_by
        } = memberData;
        if (!uuid) {
            throw "missing uuid"
        }
        if (!email) {
            throw "missing email"
        }
        if (!updated_by) {
            throw "missing updated_by"
        }
        connection.query({
            sql: "UPDATE ?? SET gender_uuid=?, first_name=?, last_name=?, email=?, password=?, business_uuid=?, slug=?, page_uuid=?, sitemap_exclude=?, active=?, updated_by=? WHERE uuid=?",
            values: [resourceCode ?? "member", gender_uuid, first_name, last_name, email, password ? encrypt(password) : password, business_uuid, slug, page_uuid, sitemap_exclude, active, updated_by, uuid]
        }, function (error, results, fields) {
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
 * @param {string} email 
 * @returns {Promise<boolean>}
 */
function verifyEmail(email) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM member WHERE email=? LIMIT 1",
            values: [email]
        }, function (error, results, fields) {
            if (error) {
                reject(error);
            } else {
                // check the result of the query and return if the email address was valid
                if (typeof results !== "undefined" && results.length > 0) {
                    // return true if the results array size is at least one (it can be just one since the email is a unique key)
                    resolve(true);
                } else {
                    // return false if no matching email adress was found
                    resolve(false);
                }
            }
        })
    })
}

export { 
    create, 
    get, 
    getUuid, 
    remove, 
    update, 
    verifyEmail 
}