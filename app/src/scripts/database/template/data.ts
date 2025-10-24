import type {
    ResourceUUID,
    TemplateInsert,
    TemplateRaw,
    TemplateUpdate
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function get(
    templateUuid: ResourceUUID
): Promise<TemplateRaw | null> {
    const [rows] = await connection.query<TemplateRaw[]>(
        "SELECT * FROM template WHERE uuid=?",
        [templateUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function create(
    templateData: TemplateInsert
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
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
    return uuid;
}

export async function update(templateData: TemplateUpdate): Promise<void> {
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

export async function remove(uuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM template WHERE uuid=?", [uuid]);
}
