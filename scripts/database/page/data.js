// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as event from "../event/index.js";
import * as pageShared from "./shared.js";
import * as page_has_resource from "../page_has_resource/index.js";
import * as setting from "../setting/index.js";
import { shared } from "./index.js";
import { create as createUuid } from "../../shared/uuid.js";
const database = {
    event: event,
    page: {
        shared: pageShared
    },
    page_has_resource,
    setting: setting
}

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
            created_by
        } = pageData;
        for (const key of ["slug", "created_by"]) {
            if (pageData[key] === undefined) {
                throw `missing ${key}`
            }
        }
        connection.query({
            sql: "INSERT INTO ?? (uuid, slug, title, html, css, js, meta_title, meta_description, restricted, published, search_exclude, sitemap_exclude, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            values: [resourceCode ?? "page", uuid, slug, title, html, css, js, meta_title, meta_description, restricted, published, search_exclude, sitemap_exclude, created_by]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve();
            }
        })
    })
}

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
                    await database.page.shared.extend(results[0])
                    resolve(results[0])
                } else {
                    resolve(null)
                }
            }
        })
    })
}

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
                    await database.page.shared.extend(results[0])
                    resolve(results[0])
                } else {
                    resolve(null)
                }
            }
        })
    })
}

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
            updated_by
        } = pageData;
        connection.query({
            sql: "UPDATE ?? SET slug=?, title=?, description=?, html=?, css=?, js=?, meta_title=?, meta_description=?, restricted=?, published=?, search_exclude=?, sitemap_exclude=?, updated_by=? WHERE uuid=?",
            values: [resourceCode ?? "page", slug, title, description, html, css, js, meta_title, meta_description, restricted, published, search_exclude, sitemap_exclude, updated_by, uuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function updateHtml(postUuid, html) {
    return new Promise(function (resolve, reject) {
        if (html === "") {
            html = null
        }
        connection.query({
            sql: "UPDATE page SET html=? WHERE uuid=?",
            values: [html, postUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function updateCss(postUuid, css) {
    return new Promise(function (resolve, reject) {
        if (css === "") {
            css = null
        }
        connection.query({
            sql: "UPDATE page SET css=? WHERE uuid=?",
            values: [css, postUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function updateJs(postUuid, js) {
    return new Promise(function (resolve, reject) {
        if (js === "") {
            js = null
        }
        connection.query({
            sql: "UPDATE page SET js=? WHERE uuid=?",
            values: [js, postUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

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