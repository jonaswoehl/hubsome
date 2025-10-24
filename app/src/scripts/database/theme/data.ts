import type { ResourceUUID, Theme, ThemeInsert, ThemeRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function create(themeData: ThemeInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        file_uuid,
        name,
        version,
        description,
        author,
        license,
        config,
        active,
        created_by
    } = themeData;
    await connection.query(
        "INSERT INTO theme (uuid, file_uuid, name, version, description, author, license, config, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            file_uuid,
            name,
            version,
            description,
            author,
            license,
            JSON.stringify(config),
            active,
            created_by
        ]
    );
    return uuid;
}

export async function get(uuid: ResourceUUID): Promise<ThemeRaw | null> {
    const [rows] = await connection.query<ThemeRaw[]>(
        "SELECT * FROM theme WHERE uuid=?",
        [uuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function getActive(): Promise<ThemeRaw | null> {
    const [rows] = await connection.query<ThemeRaw[]>(
        "SELECT * FROM theme WHERE active=?",
        [true]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function getDefault(): Promise<ThemeRaw | null> {
    const [rows] = await connection.query<ThemeRaw[]>(
        "SELECT * FROM theme WHERE ??=?",
        ["default", true]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function getConfig(
    themeUuid: ResourceUUID
): Promise<Theme["config"] | null> {
    const [rows] = await connection.query<ThemeRaw[]>(
        "SELECT * FROM theme WHERE uuid=?",
        [themeUuid]
    );
    return rows.length > 0 ? (rows.at(0)?.config ?? null) : null;
}

export async function updateConfig(
    themeUuid: ResourceUUID,
    config: Theme["config"],
    userUuid: ResourceUUID
): Promise<void> {
    await connection.query(
        "UPDATE theme SET config=?, updated_by=? WHERE uuid=?",
        [JSON.stringify(config), userUuid, themeUuid]
    );
}

export async function setActive(
    themeUuid: ResourceUUID,
    active: boolean
): Promise<void> {
    await connection.query("UPDATE theme SET active=? WHERE uuid=?", [
        active,
        themeUuid
    ]);
}
