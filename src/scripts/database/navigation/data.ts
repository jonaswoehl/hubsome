import type {
    Navigation,
    NavigationInsert,
    NavigationUpdate,
    NavigationRaw,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function create(
    navigationData: NavigationInsert
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        type,
        code,
        name,
        title = null,
        created_by
    } = navigationData;
    await connection.query(
        "INSERT INTO navigation (uuid, type, code, name, title, created_by) VALUES (?, ?, ?, ?, ?, ?)",
        [uuid, type, code, name, title, created_by]
    );
    return uuid;
}

export async function get(
    navigationUuid: ResourceUUID
): Promise<NavigationRaw | null> {
    const [rows] = await connection.query<NavigationRaw[]>(
        "SELECT * FROM navigation WHERE uuid=?",
        [navigationUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function getByCode(
    code: Navigation["code"]
): Promise<NavigationRaw | null> {
    const [rows] = await connection.query<NavigationRaw[]>(
        "SELECT * FROM navigation WHERE code=?",
        [code]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function remove(navigationUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM navigation WHERE uuid=?", [
        navigationUuid
    ]);
}

export async function update(navigationData: NavigationUpdate): Promise<void> {
    const { uuid, type, code, name, title = null, updated_by } = navigationData;
    await connection.query(
        "UPDATE navigation SET type=?, code=?, name=?, title=?, updated_by=? WHERE uuid=?",
        [type, code, name, title, updated_by, uuid]
    );
}
