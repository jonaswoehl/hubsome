import connection from "../setup/connection.js";
import { create as createUuid } from "../../shared/uuid.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} templateUuid
 * @returns {Promise<import("@hubsome/types").Template | null>}
 */
async function get(templateUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM template WHERE uuid=?",
        [templateUuid]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").Template} templateData
 * @returns {Promise<void>}
 */
async function create(templateData) {
    const {
        uuid = createUuid(),
        type,
        kind,
        code,
        name = null,
        html = null,
        css = null,
        js = null,
        inline_css = false,
        default: isDefault = false,
        created_by
    } = templateData;
    await connection.query(
        "INSERT INTO template (uuid, type, kind, code, name, html, css, js, inline_css, `default`, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            type,
            kind,
            code,
            name,
            html,
            css,
            js,
            inline_css,
            isDefault,
            created_by
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").Template} templateData
 * @returns {Promise<void>}
 */
async function update(templateData) {
    const {
        uuid,
        type,
        kind,
        code,
        name,
        html,
        css,
        js,
        inline_css,
        updated_by
    } = templateData;
    await connection.query(
        "UPDATE template SET type=?, kind=?, code=?, name=?, html=?, css=?, js=?, inline_css=?, updated_by=? WHERE uuid=?",
        [type, kind, code, name, html, css, js, inline_css, updated_by, uuid]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} uuid
 * @returns {Promise<void>}
 */
async function remove(uuid) {
    await connection.query("DELETE FROM template WHERE uuid=?", [uuid]);
}

export { get, create, update, remove };
