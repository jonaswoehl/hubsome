import type {
    Navigation,
    NavigationInsert,
    NavigationUpdate,
    NavigationRaw,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

export async function create(
    navigationData: NavigationInsert
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        type,
        code,
        name,
        title = null,
    } = navigationData;
    const created_by = getCreatedBy(navigationData);
    await connection.query(
        "INSERT INTO navigation (uuid, type, code, name, title, created_by) VALUES ($1, $2, $3, $4, $5, $6)",
        [uuid, type, code, name, title, created_by]
    );
    return uuid;
}

export async function get(
    navigationUuid: ResourceUUID
): Promise<NavigationRaw | null> {
    const result = await connection.query<NavigationRaw>(
        "SELECT * FROM navigation WHERE uuid = $1",
        [navigationUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function getByCode(
    code: Navigation["code"]
): Promise<NavigationRaw | null> {
    const result = await connection.query<NavigationRaw>(
        "SELECT * FROM navigation WHERE code = $1",
        [code]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function remove(navigationUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM navigation WHERE uuid = $1", [
        navigationUuid
    ]);
}

export async function update(navigationData: NavigationUpdate): Promise<void> {
    const { uuid, type, code, name, title = null } = navigationData;
    const updated_by = getUpdatedBy(navigationData);
    await connection.query(
        "UPDATE navigation SET type = $1, code = $2, name = $3, title = $4, updated_by = $5 WHERE uuid = $6",
        [type, code, name, title, updated_by, uuid]
    );
}
