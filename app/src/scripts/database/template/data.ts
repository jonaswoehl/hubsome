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
    const result = await connection.query<TemplateRaw>(
        "SELECT * FROM template WHERE uuid = $1",
        [templateUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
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
        'INSERT INTO template (uuid, type, kind, code, name, html, css, js, inline_css, "default", created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)',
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
        "UPDATE template SET type = $1, kind = $2, code = $3, name = $4, html = $5, css = $6, js = $7, inline_css = $8, updated_by = $9 WHERE uuid = $10",
        [type, kind, code, name, html, css, js, inline_css, updated_by, uuid]
    );
}

export async function remove(uuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM template WHERE uuid = $1", [uuid]);
}
