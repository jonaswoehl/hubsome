import type {
    ResourceUUID,
    ScriptInsert,
    ScriptRaw,
    ScriptUpdate
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";

import shared from "@src/scripts/shared/index.js";

export async function get(scriptUuid: ResourceUUID): Promise<ScriptRaw | null> {
    const [rows] = await connection.query<ScriptRaw[]>(
        "SELECT * FROM script WHERE uuid=?",
        [scriptUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function create(scriptData: ScriptInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        name,
        code,
        description = null,
        source = null,
        defer = false,
        async = false,
        js = null,
        active = false,
        created_by
    } = scriptData;
    await connection.query(
        "INSERT INTO script (uuid, name, code, description, source, defer, async, js, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            name,
            code,
            description,
            source,
            defer,
            async,
            js,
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
        source = null,
        defer = false,
        async = false,
        js = null,
        active = false,
        updated_by
    } = scriptData;
    await connection.query(
        "UPDATE script SET name=?, code=?, description=?, source=?, defer=?, async=?, js=?, active=?, updated_by=? WHERE uuid=?",
        [
            name,
            code,
            description,
            source,
            defer,
            async,
            js,
            active,
            updated_by,
            uuid
        ]
    );
}

export async function remove(scriptUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM script WHERE uuid=?", [scriptUuid]);
}
