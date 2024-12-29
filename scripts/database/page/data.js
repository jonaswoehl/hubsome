import connection from "../setup/connection.js";
import { create as createUuid } from "../../shared/uuid.js";

/**
 * 
 * @param {import("@hubsome/types").Page} pageData 
 * @param {import("@hubsome/types").ResourceIdentifier} [resourceCode] 
 * @returns {Promise<void>}
 */
function create(pageData, resourceCode) {
    return new Promise(function (resolve, reject) {
        const {
            uuid = createUuid(),
            slug,
            title = null,
            html = null,
            css = null,
            js = null,
            meta_title = null,
            meta_description = null,
            restricted = false,
            published = false,
            search_exclude = false,
            sitemap_exclude = false,
            param_allow = false,
            created_by
        } = pageData;
        for (const key of ["slug", "created_by"]) {
            if (pageData[key] === undefined) {
                throw `missing ${key}`
            }
        }
        connection.query({
            sql: "INSERT INTO ?? (uuid, slug, title, html, css, js, meta_title, meta_description, restricted, published, search_exclude, sitemap_exclude, param_allow, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            values: [resourceCode ?? "page", uuid, slug, title, html, css, js, meta_title, meta_description, restricted, published, search_exclude, sitemap_exclude, param_allow, created_by]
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
 * @param {import("@hubsome/types").ResourceUUID} pageUuid 
 * @param {import("@hubsome/types").ResourceIdentifier} [resourceCode] 
 * @returns {Promise<import("@hubsome/types").Page | null>}
 */
function get(pageUuid, resourceCode) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM ?? WHERE uuid=?",
            values: [resourceCode ?? "page", pageUuid]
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
 * @param {import("@hubsome/types").Slug} slug 
 * @returns {Promise<import("@hubsome/types").Page | null>}
 */
function getBySlug(slug) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM page WHERE slug=?",
            values: [slug]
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
 * @param {import("@hubsome/types").Page} pageData 
 * @param {import("@hubsome/types").ResourceIdentifier} resourceCode 
 * @returns {Promise<void>}
 */
function update(pageData, resourceCode) {
    return new Promise(function (resolve, reject) {
        const {
            uuid,
            slug = null,
            title = null,
            description = null,
            html = null,
            css = null,
            js = null,
            meta_title = null,
            meta_description = null,
            restricted = false,
            published = false,
            search_exclude = false,
            sitemap_exclude = false,
            param_allow = false,
            updated_by
        } = pageData;
        connection.query({
            sql: "UPDATE ?? SET slug=?, title=?, description=?, html=?, css=?, js=?, meta_title=?, meta_description=?, restricted=?, published=?, search_exclude=?, sitemap_exclude=?, param_allow=?, updated_by=? WHERE uuid=?",
            values: [resourceCode ?? "page", slug, title, description, html, css, js, meta_title, meta_description, restricted, published, search_exclude, sitemap_exclude, param_allow, updated_by, uuid]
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
 * @param {import("@hubsome/types").ResourceUUID} pageUuid 
 * @param {string | null} html 
 * @returns {Promise<void>}
 */
function updateHtml(pageUuid, html) {
    return new Promise(function (resolve, reject) {
        if (html === "") {
            html = null
        }
        connection.query({
            sql: "UPDATE page SET html=? WHERE uuid=?",
            values: [html, pageUuid]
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
 * @param {import("@hubsome/types").ResourceUUID} pageUuid 
 * @param {string | null} css 
 * @returns {Promise<void>}
 */
function updateCss(pageUuid, css) {
    return new Promise(function (resolve, reject) {
        if (css === "") {
            css = null
        }
        connection.query({
            sql: "UPDATE page SET css=? WHERE uuid=?",
            values: [css, pageUuid]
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
 * @param {import("@hubsome/types").ResourceUUID} pageUuid 
 * @param {string} js 
 * @returns {Promise<void>}
 */
function updateJs(pageUuid, js) {
    return new Promise(function (resolve, reject) {
        if (js === "") {
            js = null
        }
        connection.query({
            sql: "UPDATE page SET js=? WHERE uuid=?",
            values: [js, pageUuid]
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
 * @param {string} property 
 * @param {*} value 
 * @returns {Promise<void>}
 */
function updateProperty(uuid, property, value) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "UPDATE page SET ??=? WHERE uuid=?",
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

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} pageUuid 
 * @param {import("@hubsome/types").ResourceIdentifier} resourceCode 
 * @returns {Promise<void>}
 */
function remove(pageUuid, resourceCode) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM ?? WHERE uuid=?",
            values: [resourceCode ?? "page", pageUuid]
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
    getBySlug, 
    remove,
    update, 
    updateHtml, 
    updateCss, 
    updateJs, 
    updateProperty 
};