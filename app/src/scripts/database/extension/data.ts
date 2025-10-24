import type {
    Extension,
    ExtensionInsert,
    ExtensionRaw,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function create(
    extensionData: ExtensionInsert
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        code,
        name,
        version,
        config,
        data = null,
        active
    } = extensionData;
    await connection.query(
        "INSERT INTO extension (uuid, code, name, version, config, data, active) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [uuid, code, name, version, JSON.stringify(config), data, active]
    );
    return uuid;
}

export async function get(
    extensionUuid: ResourceUUID
): Promise<ExtensionRaw | null> {
    const [rows] = await connection.query<ExtensionRaw[]>(
        "SELECT * FROM extension WHERE uuid=?",
        [extensionUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function getByCode(
    code: Extension["code"]
): Promise<ExtensionRaw | null> {
    const [rows] = await connection.query<ExtensionRaw[]>(
        "SELECT * FROM extension WHERE code=?",
        [code]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function updateData(
    extensionUuid: ResourceUUID,
    data: any
): Promise<void> {
    await connection.query("UPDATE extension SET data=? WHERE uuid=?", [
        JSON.stringify(data),
        extensionUuid
    ]);
}

export async function getConfig(
    extensionUuid: ResourceUUID
): Promise<Extension["config"] | null> {
    const [rows] = await connection.query<ExtensionRaw[]>(
        "SELECT * FROM extension WHERE uuid=?",
        [extensionUuid]
    );
    return rows.at(0)?.config ?? null;
}

export async function updateConfig(
    extensionUuid: ResourceUUID,
    config: Extension["config"]
): Promise<void> {
    await connection.query("UPDATE extension SET config=? WHERE uuid=?", [
        JSON.stringify(config),
        extensionUuid
    ]);
}
