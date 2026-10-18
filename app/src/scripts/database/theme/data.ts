import type { ResourceUUID, Theme, ThemeInsert, ThemeRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { getCreatedBy, resolve } from "@src/scripts/shared/issuer.js";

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
    } = themeData;
    const created_by = getCreatedBy(themeData);
    await connection.query(
        "INSERT INTO theme (uuid, file_uuid, name, version, description, author, license, config, active, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)",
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
    const result = await connection.query<ThemeRaw>(
        "SELECT * FROM theme WHERE uuid = $1",
        [uuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function getActive(): Promise<ThemeRaw | null> {
    const result = await connection.query<ThemeRaw>(
        "SELECT * FROM theme WHERE active = $1",
        [true]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function getDefault(): Promise<ThemeRaw | null> {
    const result = await connection.query<ThemeRaw>(
        'SELECT * FROM theme WHERE "default" = $1',
        [true]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function getConfig(
    themeUuid: ResourceUUID
): Promise<Theme["config"] | null> {
    const result = await connection.query<ThemeRaw>(
        "SELECT * FROM theme WHERE uuid = $1",
        [themeUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0)?.config ?? null) : null;
}

export async function updateConfig(
    themeUuid: ResourceUUID,
    config: Theme["config"],
    userUuid?: ResourceUUID | null
): Promise<void> {
    userUuid = resolve(userUuid, "updated_by");
    await connection.query(
        "UPDATE theme SET config = $1, updated_by = $2 WHERE uuid = $3",
        [JSON.stringify(config), userUuid, themeUuid]
    );
}

export async function setActive(
    themeUuid: ResourceUUID,
    active: boolean
): Promise<void> {
    await connection.query("UPDATE theme SET active = $1 WHERE uuid = $2", [
        active,
        themeUuid
    ]);
}
