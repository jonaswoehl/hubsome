import type {
    ResourceUUID,
    TemplateInsert,
    TemplateRaw,
    TemplateUpdate
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

export async function get(
    templateUuid: ResourceUUID
): Promise<TemplateRaw | null> {
    const result = await connection.query<TemplateRaw>(
        "SELECT * FROM template WHERE uuid = $1",
        [templateUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function getByCode(
    templateCode: TemplateRaw["code"]
): Promise<TemplateRaw | null> {
    const result = await connection.query<TemplateRaw>(
        "SELECT * FROM template WHERE code = $1",
        [templateCode]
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
        content = null,
        inline_css = false,
        default: isDefault = false,
    } = templateData;
    const created_by = getCreatedBy(templateData);
    await connection.query(
        'INSERT INTO template (uuid, type, kind, code, name, content, inline_css, "default", created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)',
        [
            uuid,
            type,
            kind,
            code,
            name,
            JSON.stringify(content),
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
        content,
        inline_css,
    } = templateData;
    const updated_by = getUpdatedBy(templateData);
    await connection.query(
        "UPDATE template SET type = $1, kind = $2, code = $3, name = $4, content = $5, inline_css = $6, updated_by = $7 WHERE uuid = $8",
        [type, kind, code, name, JSON.stringify(content), inline_css, updated_by, uuid]
    );
}

export async function remove(uuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM template WHERE uuid = $1", [uuid]);
}
