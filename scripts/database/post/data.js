// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as event from "../event/index.js";
const database = {
    event: event
}
import * as shared from "../../shared/index.js";

function create(postData) {
    return new Promise(function (resolve, reject) {
        const {
            uuid = shared.uuid.create(),
            slug,
            title = null,
            excerpt = null,
            html = null,
            css = null,
            js = null,
            meta_title = null,
            meta_description = null,
            published = false,
            restricted = false,
            featured = false,
            search_exclude = false,
            sitemap_exclude = false,
            param_allow = false,
            published_at,
            created_by
        } = postData;
        connection.query({
            sql: "INSERT INTO post (uuid, slug, title, html, css, js, meta_title, meta_description, excerpt, published, featured, restricted, search_exclude, sitemap_exclude, param_allow, published_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, slug, title, html, css, js, meta_title, meta_description, excerpt, published, featured, restricted, search_exclude, sitemap_exclude, param_allow, published_at, created_by]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve();
            }
        })
    })
}

function get(postUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM post WHERE uuid=?",
            values: [postUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results[0])
            }
        })
    })
}

function getBySlug(slug) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM post WHERE slug=?",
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

function update(postData) {
    return new Promise(function (resolve, reject) {
        const {
            uuid,
            slug,
            title = null,
            excerpt = null,
            html = null,
            css = null,
            js = null,
            meta_title = null,
            meta_description = null,
            published = false,
            restricted = false,
            featured = false,
            search_exclude = false,
            sitemap_exclude = false,
            param_allow = false,
            published_at,
            updated_by
        } = postData;
        connection.query({
            sql: "UPDATE post SET slug=?, title=?, html=?, css=?, js=?, meta_title=?, meta_description=?, excerpt=?, published=?, restricted=?, featured=?, search_exclude=?, sitemap_exclude=?, param_allow=?, published_at=?, updated_by=? WHERE uuid=?",
            values: [slug, title, html, css, js, meta_title, meta_description, excerpt, published, restricted, featured, search_exclude, sitemap_exclude, param_allow, published_at, updated_by, uuid]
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
            sql: "UPDATE post SET html=? WHERE uuid=?",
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
            sql: "UPDATE post SET css=? WHERE uuid=?",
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
            sql: "UPDATE post SET js=? WHERE uuid=?",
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
            sql: "UPDATE post SET ??=? WHERE uuid=?",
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

function remove(postUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM post WHERE uuid=?",
            values: [postUuid]
        }, function(error, results, fields) {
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
    update, 
    updateHtml, 
    updateCss, 
    updateJs, 
    updateProperty,
    remove
};