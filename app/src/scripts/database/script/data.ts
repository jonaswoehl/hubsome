import type {
    ResourceUUID,
    ScriptInsert,
    ScriptRaw,
    ScriptUpdate
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";

import shared from "@src/scripts/shared/index.js";
import { getPosition, getVariant } from "@src/scripts/database/script/shared.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

export async function get(scriptUuid: ResourceUUID): Promise<ScriptRaw | null> {
    const result = await connection.query<ScriptRaw>(
        "SELECT * FROM script WHERE uuid = $1",
        [scriptUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function create(scriptData: ScriptInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        name,
        code,
        description = null,
        active = false,
    } = scriptData;
    const { type, source, defer, async, js, html } = getVariant(scriptData);
    const position = getPosition(scriptData);
    const created_by = getCreatedBy(scriptData);
    await connection.query(
        "INSERT INTO script (uuid, name, code, description, type, source, defer, async, js, html, position, active, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)",
        [
            uuid,
            name,
            code,
            description,
            type,
            source,
            defer,
            async,
            js,
            html,
            position,
            active,
            created_by
        ]
    );
    return uuid;
}

export async function update(scriptData: ScriptUpdate): Promise<void> {
    const {
        uuid,
        name,
        code,
        description = null,
        active = false,
    } = scriptData;
    const { type, source, defer, async, js, html } = getVariant(scriptData);
    const position = getPosition(scriptData);
    const updated_by = getUpdatedBy(scriptData);
    await connection.query(
        "UPDATE script SET name = $1, code = $2, description = $3, type = $4, source = $5, defer = $6, async = $7, js = $8, html = $9, position = $10, active = $11, updated_by = $12 WHERE uuid = $13",
        [
            name,
            code,
            description,
            type,
            source,
            defer,
            async,
            js,
            html,
            position,
            active,
            updated_by,
            uuid
        ]
    );
}

export async function remove(scriptUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM script WHERE uuid = $1", [scriptUuid]);
}
