import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 *
 * @param {import("@hubsome/types").Post} postData
 * @returns {Promise<void>}
 */
async function create(postData) {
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
    await connection.query(
        "INSERT INTO post (uuid, slug, title, html, css, js, meta_title, meta_description, excerpt, published, featured, restricted, search_exclude, sitemap_exclude, param_allow, published_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            slug,
            title,
            html,
            css,
            js,
            meta_title,
            meta_description,
            excerpt,
            published,
            featured,
            restricted,
            search_exclude,
            sitemap_exclude,
            param_allow,
            published_at,
            created_by
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} postUuid
 * @returns {Promise<import("@hubsome/types").Post | null>}
 */
async function get(postUuid) {
    const [rows] = await connection.query("SELECT * FROM post WHERE uuid=?", [
        postUuid
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").Slug} slug
 * @returns {Promise<import("@hubsome/types").Post | null>}
 */
async function getBySlug(slug) {
    const [rows] = await connection.query("SELECT * FROM post WHERE slug=?", [
        slug
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").Post} postData
 * @returns {Promise<void>}
 */
async function update(postData) {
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
    await connection.query(
        "UPDATE post SET slug=?, title=?, html=?, css=?, js=?, meta_title=?, meta_description=?, excerpt=?, published=?, restricted=?, featured=?, search_exclude=?, sitemap_exclude=?, param_allow=?, published_at=?, updated_by=? WHERE uuid=?",
        [
            slug,
            title,
            html,
            css,
            js,
            meta_title,
            meta_description,
            excerpt,
            published,
            restricted,
            featured,
            search_exclude,
            sitemap_exclude,
            param_allow,
            published_at,
            updated_by,
            uuid
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} postUuid
 * @param {string} html
 * @returns {Promise<void>}
 */
async function updateHtml(postUuid, html) {
    await connection.query("UPDATE post SET html=? WHERE uuid=?", [
        html ? html : null,
        postUuid
    ]);
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} postUuid
 * @param {string} css
 * @returns {Promise<void>}
 */
async function updateCss(postUuid, css) {
    await connection.query("UPDATE post SET css=? WHERE uuid=?", [
        css ? css : null,
        postUuid
    ]);
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} postUuid
 * @param {string} js
 * @returns {Promise<void>}
 */
async function updateJs(postUuid, js) {
    await connection.query("UPDATE post SET js=? WHERE uuid=?", [
        js ? js : null,
        postUuid
    ]);
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} uuid
 * @param {string} property
 * @param {*} value
 * @returns {Promise<void>}
 */
async function updateProperty(uuid, property, value) {
    await connection.query("UPDATE post SET ??=? WHERE uuid=?", [
        property,
        value,
        uuid
    ]);
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} postUuid
 * @returns {Promise<void>}
 */
async function remove(postUuid) {
    await connection.query("DELETE FROM post WHERE uuid=?", [postUuid]);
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
