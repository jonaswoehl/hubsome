import connection from "../setup/connection.js";
import { create as createUuid } from "../../shared/uuid.js";

/**
 *
 * @param {import("@hubsome/types").Page} pageData
 * @param {import("@hubsome/types").ResourceIdentifier} [resourceCode]
 * @returns {Promise<void>}
 */
async function create(pageData, resourceCode) {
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
            throw `missing ${key}`;
        }
    }
    await connection.query(
        "INSERT INTO ?? (uuid, slug, title, html, css, js, meta_title, meta_description, restricted, published, search_exclude, sitemap_exclude, param_allow, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            resourceCode ?? "page",
            uuid,
            slug,
            title,
            html,
            css,
            js,
            meta_title,
            meta_description,
            restricted,
            published,
            search_exclude,
            sitemap_exclude,
            param_allow,
            created_by
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} pageUuid
 * @param {import("@hubsome/types").ResourceIdentifier} [resourceCode]
 * @returns {Promise<import("@hubsome/types").Page | null>}
 */
async function get(pageUuid, resourceCode) {
    const [rows] = await connection.query("SELECT * FROM ?? WHERE uuid=?", [
        resourceCode ?? "page",
        pageUuid
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").Slug} slug
 * @returns {Promise<import("@hubsome/types").Page | null>}
 */
async function getBySlug(slug) {
    const [rows] = await connection.query("SELECT * FROM page WHERE slug=?", [
        slug
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").Page} pageData
 * @param {import("@hubsome/types").ResourceIdentifier} [resourceCode]
 * @returns {Promise<void>}
 */
async function update(pageData, resourceCode) {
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
    await connection.query(
        "UPDATE ?? SET slug=?, title=?, description=?, html=?, css=?, js=?, meta_title=?, meta_description=?, restricted=?, published=?, search_exclude=?, sitemap_exclude=?, param_allow=?, updated_by=? WHERE uuid=?",
        [
            resourceCode ?? "page",
            slug,
            title,
            description,
            html,
            css,
            js,
            meta_title,
            meta_description,
            restricted,
            published,
            search_exclude,
            sitemap_exclude,
            param_allow,
            updated_by,
            uuid
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} pageUuid
 * @param {string | null} html
 * @returns {Promise<void>}
 */
async function updateHtml(pageUuid, html) {
    await connection.query("UPDATE page SET html=? WHERE uuid=?", [
        html ? html : null,
        pageUuid
    ]);
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} pageUuid
 * @param {string | null} css
 * @returns {Promise<void>}
 */
async function updateCss(pageUuid, css) {
    await connection.query("UPDATE page SET css=? WHERE uuid=?", [
        css ? css : null,
        pageUuid
    ]);
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} pageUuid
 * @param {string} js
 * @returns {Promise<void>}
 */
async function updateJs(pageUuid, js) {
    await connection.query("UPDATE page SET js=? WHERE uuid=?", [
        js ? js : null,
        pageUuid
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
    await connection.query("UPDATE page SET ??=? WHERE uuid=?", [
        property,
        value,
        uuid
    ]);
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} pageUuid
 * @param {import("@hubsome/types").ResourceIdentifier} resourceCode
 * @returns {Promise<void>}
 */
async function remove(pageUuid, resourceCode) {
    await connection.query("DELETE FROM ?? WHERE uuid=?", [
        resourceCode ?? "page",
        pageUuid
    ]);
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
